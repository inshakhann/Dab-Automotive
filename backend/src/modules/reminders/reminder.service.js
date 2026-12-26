const pool = require("../../config/db");
const crypto = require("node:crypto");
const {
  sendBookingReminder,
  sendOwnerOperationalAlert,
} = require("../../integrations/email.service");
const {
  initWhatsApp,
  sendBookingWhatsAppReminder,
} = require("../../integrations/whatsapp.service");
const { sendBookingVoiceCallReminder } = require("../../integrations/voice.service");

const MAX_RETRIES = 3;
const DELIVERY_LEASE_SECONDS = 120;
const PROVIDER_TIMEOUT_MS = 15000;
const RETRY_DELAY_SECONDS = [60, 300];
const DELIVERY_CHANNELS = ["email", "whatsapp", "voice", "in_app"];

async function insertInAppNotificationSafe(client, { userId, title, message, type }) {
  const check = await client.query(
    "SELECT to_regclass('notifications') AS table_name"
  );
  if (!check.rows[0]?.table_name) {
    return false;
  }

  await client.query(
    `INSERT INTO notifications (user_id, title, message, type)
     VALUES ($1, $2, $3, $4)`,
    [userId, title, message, type || "reminder"]
  );
  return true;
}

async function getActiveOwners(client) {
  const result = await client.query(
    `SELECT u.id, u.full_name, u.email
     FROM users u
     JOIN roles r ON r.id = u.role_id
     WHERE r.name = 'owner' AND u.status = 'active'`
  );
  return result.rows;
}

async function scanAndAlertOwnerIssues() {
  if (process.env.OWNER_ALERTS_ENABLED === "false") {
    return { delayedAlerts: 0, unconfirmedAlerts: 0 };
  }
  const client = await pool.connect();

  try {
    const owners = await getActiveOwners(client);
    if (owners.length === 0) {
      return { delayedAlerts: 0, unconfirmedAlerts: 0 };
    }

    let delayedAlerts = 0;
    let unconfirmedAlerts = 0;

    const unconfirmedResult = await client.query(
      `SELECT b.booking_id, b.booking_reference, b.start_time,
              p.name AS package_name, v.make, v.model, v.plate_no
       FROM service_bookings b
       JOIN service_packages p ON p.package_id = b.package_id
       JOIN vehicles v ON v.vehicle_id = b.vehicle_id
       WHERE b.status = 'pending'
         AND b.start_time <= CURRENT_TIMESTAMP + INTERVAL '2 hours'`
    );

    for (const booking of unconfirmedResult.rows) {
      const insertCheck = await client.query(
        `INSERT INTO reminders (booking_id, reminder_type, scheduled_at, status, alert_date)
         VALUES ($1, 'unconfirmed_booking', CURRENT_TIMESTAMP, 'pending', CURRENT_DATE)
         ON CONFLICT (booking_id, reminder_type, alert_date) DO NOTHING
         RETURNING reminder_id`,
        [booking.booking_id]
      );

      if (insertCheck.rows.length === 0) continue;

      const reminderId = insertCheck.rows[0].reminder_id;
      const startStr = new Date(booking.start_time).toLocaleString("en-PK", {
        timeZone: "Asia/Karachi",
      });
      const title = `Unconfirmed Booking Alert: ${booking.booking_reference}`;
      const message = `Booking ${booking.booking_reference} for ${booking.make} ${booking.model} (${booking.plate_no}) - ${booking.package_name} scheduled at ${startStr} is still unconfirmed.`;

      try {
        for (const owner of owners) {
          await sendOwnerOperationalAlert({ email: owner.email, title, message });
          await insertInAppNotificationSafe(client, {
            userId: owner.id,
            title,
            message,
            type: "unconfirmed_booking",
          });
        }

        await client.query(
          "UPDATE reminders SET status = 'sent', sent_at = CURRENT_TIMESTAMP WHERE reminder_id = $1",
          [reminderId]
        );
        unconfirmedAlerts += 1;
      } catch (err) {
        await client.query(
          "UPDATE reminders SET status = 'failed', retry_count = retry_count + 1 WHERE reminder_id = $1",
          [reminderId]
        );
        console.error("Unconfirmed booking alert failed:", err.message);
      }
    }

    const jobCardsCheck = await client.query(
      "SELECT to_regclass('job_cards') AS table_name"
    );
    const hasJobCardsTable = Boolean(jobCardsCheck.rows[0]?.table_name);

    const delayedQuery = hasJobCardsTable
      ? `SELECT DISTINCT ON (b.booking_id)
                b.booking_id, b.booking_reference,
                COALESCE(jc.deadline, b.end_time) AS due_time,
                p.name AS package_name, v.make, v.model, v.plate_no
         FROM service_bookings b
         LEFT JOIN job_cards jc ON jc.booking_id = b.booking_id
         JOIN service_packages p ON p.package_id = b.package_id
         JOIN vehicles v ON v.vehicle_id = b.vehicle_id
         WHERE (
           jc.id IS NOT NULL
           AND jc.status NOT IN ('Completed', 'Archived', 'Cancelled', 'completed', 'cancelled')
           AND jc.deadline IS NOT NULL
           AND jc.deadline < CURRENT_TIMESTAMP
         ) OR (
           jc.id IS NULL
           AND b.status = 'confirmed'
           AND b.end_time < CURRENT_TIMESTAMP
         )`
      : `SELECT b.booking_id, b.booking_reference, b.end_time AS due_time,
                p.name AS package_name, v.make, v.model, v.plate_no
         FROM service_bookings b
         JOIN service_packages p ON p.package_id = b.package_id
         JOIN vehicles v ON v.vehicle_id = b.vehicle_id
         WHERE b.status = 'confirmed'
           AND b.end_time < CURRENT_TIMESTAMP`;

    const delayedResult = await client.query(delayedQuery);

    for (const job of delayedResult.rows) {
      const insertCheck = await client.query(
        `INSERT INTO reminders (booking_id, reminder_type, scheduled_at, status, alert_date)
         VALUES ($1, 'delayed_job', CURRENT_TIMESTAMP, 'pending', CURRENT_DATE)
         ON CONFLICT (booking_id, reminder_type, alert_date) DO NOTHING
         RETURNING reminder_id`,
        [job.booking_id]
      );

      if (insertCheck.rows.length === 0) continue;

      const reminderId = insertCheck.rows[0].reminder_id;
      const dueStr = new Date(job.due_time).toLocaleString("en-PK", {
        timeZone: "Asia/Karachi",
      });
      const title = `Delayed Job Alert: ${job.booking_reference}`;
      const message = `Service job for booking ${job.booking_reference} (${job.make} ${job.model} - ${job.plate_no}, ${job.package_name}) passed its expected completion time (${dueStr}).`;

      try {
        for (const owner of owners) {
          await sendOwnerOperationalAlert({ email: owner.email, title, message });
          await insertInAppNotificationSafe(client, {
            userId: owner.id,
            title,
            message,
            type: "delayed_job",
          });
        }

        await client.query(
          "UPDATE reminders SET status = 'sent', sent_at = CURRENT_TIMESTAMP WHERE reminder_id = $1",
          [reminderId]
        );
        delayedAlerts += 1;
      } catch (err) {
        await client.query(
          "UPDATE reminders SET status = 'failed', retry_count = retry_count + 1 WHERE reminder_id = $1",
          [reminderId]
        );
        console.error("Delayed job alert failed:", err.message);
      }
    }

    return { delayedAlerts, unconfirmedAlerts };
  } finally {
    client.release();
  }
}

function isAmbiguousProviderFailure(error) {
  const code = error?.code || error?.cause?.code;
  return error?.name === "TimeoutError" || [
    "REMINDER_PROVIDER_TIMEOUT",
    "ETIMEDOUT",
    "ECONNRESET",
    "ECONNABORTED",
    "EPIPE",
    "ESOCKET",
    "ABORT_ERR",
    "UND_ERR_CONNECT_TIMEOUT",
    "UND_ERR_HEADERS_TIMEOUT",
    "UND_ERR_BODY_TIMEOUT",
  ].includes(code);
}

async function callProvider(send) {
  let timer;
  try {
    return await Promise.race([
      Promise.resolve().then(send),
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const error = new Error("Reminder provider timed out.");
          error.code = "REMINDER_PROVIDER_TIMEOUT";
          reject(error);
        }, PROVIDER_TIMEOUT_MS);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function claimDueReminder(claimToken) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `WITH candidate AS (
         SELECT r.reminder_id
         FROM reminders r
         JOIN service_bookings b ON b.booking_id = r.booking_id
         WHERE r.reminder_type IN ('24_hours', '2_hours')
           AND b.status IN ('pending', 'confirmed')
           AND (r.delivery_lease_until IS NULL OR r.delivery_lease_until <= CURRENT_TIMESTAMP)
           AND (
             (r.status = 'pending' AND r.scheduled_at <= CURRENT_TIMESTAMP)
             OR (
               r.status = 'failed'
               AND (
                 NOT (r.channel_results ?& $2::text[])
                 OR (
                   r.retry_count < $1
                   AND (r.retry_after IS NULL OR r.retry_after <= CURRENT_TIMESTAMP)
                   AND EXISTS (
                     SELECT 1
                     FROM jsonb_each_text(r.channel_results) AS channel(key, value)
                     WHERE channel.value = 'failed'
                   )
                 )
               )
             )
           )
         ORDER BY r.reminder_id
         LIMIT 1
         FOR UPDATE OF r SKIP LOCKED
       ),
       claimed AS (
         UPDATE reminders r
         SET channel_results = CASE
               WHEN r.delivery_claim_token IS NOT NULL THEN COALESCE(
                 (
                   SELECT jsonb_object_agg(
                     channel.key,
                     CASE
                       WHEN channel.value = '"sending"'::jsonb THEN '"unknown"'::jsonb
                       ELSE channel.value
                     END
                   )
                   FROM jsonb_each(r.channel_results) AS channel(key, value)
                 ),
                 '{}'::jsonb
               )
               ELSE r.channel_results
             END,
             delivery_claim_token = $3,
             delivery_lease_until = CURRENT_TIMESTAMP + ($4::int * INTERVAL '1 second')
         FROM candidate
         WHERE r.reminder_id = candidate.reminder_id
         RETURNING r.reminder_id, r.channel_results
       )
       SELECT r.reminder_id, r.booking_id, r.reminder_type,
              claimed.channel_results,
              r.retry_count, r.retry_after, r.delivery_generation,
              b.booking_reference, b.start_time,
              u.id AS user_id, u.full_name, u.email, u.phone,
              p.name AS package_name, v.make, v.model
       FROM claimed
       JOIN reminders r ON r.reminder_id = claimed.reminder_id
       JOIN service_bookings b ON b.booking_id = r.booking_id
       JOIN customers c ON c.customer_id = b.customer_id
       JOIN users u ON u.id = c.user_id
       JOIN service_packages p ON p.package_id = b.package_id
       JOIN vehicles v ON v.vehicle_id = b.vehicle_id`,
      [MAX_RETRIES, DELIVERY_CHANNELS, claimToken, DELIVERY_LEASE_SECONDS],
    );
    await client.query("COMMIT");
    return result.rows[0] || null;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function persistChannelResults(reminder, claimToken, results) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const update = await client.query(
      `UPDATE reminders r
       SET channel_results = $4,
           delivery_lease_until = CURRENT_TIMESTAMP + ($5::int * INTERVAL '1 second')
       WHERE r.reminder_id = $1
         AND r.delivery_claim_token = $2
         AND r.delivery_generation = $3
         AND r.delivery_lease_until > CURRENT_TIMESTAMP
         AND r.status IN ('pending', 'failed')
         AND EXISTS (
           SELECT 1 FROM service_bookings b
           WHERE b.booking_id = r.booking_id
             AND b.status IN ('pending', 'confirmed')
         )
       RETURNING r.reminder_id`,
      [
        reminder.reminder_id,
        claimToken,
        reminder.delivery_generation,
        results,
        DELIVERY_LEASE_SECONDS,
      ],
    );
    await client.query("COMMIT");
    return update.rowCount === 1;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function attemptProviderChannel(
  reminder,
  claimToken,
  results,
  channel,
  enabled,
  send,
  retryEligible,
) {
  if (results[channel] && results[channel] !== "failed") return true;
  if (results[channel] === "failed" && !retryEligible) return true;

  if (!enabled) {
    results[channel] ??= "disabled";
    return persistChannelResults(reminder, claimToken, results);
  }

  results[channel] = "sending";
  if (!(await persistChannelResults(reminder, claimToken, results))) return false;

  let outcome;
  try {
    outcome = (await callProvider(send)) ? "accepted" : "failed";
  } catch (error) {
    outcome = isAmbiguousProviderFailure(error) ? "unknown" : "failed";
    const code = typeof error?.code === "string" && /^[A-Z0-9_]{1,40}$/.test(error.code)
      ? error.code
      : error?.name === "TimeoutError"
        ? "TimeoutError"
        : "ProviderError";
    console.error("Booking reminder provider attempt failed", {
      channel,
      outcome,
      code,
    });
  }

  results[channel] = outcome;
  return persistChannelResults(reminder, claimToken, results);
}

async function recordInAppNotification(reminder, claimToken, results) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const claim = await client.query(
      `SELECT r.reminder_id
       FROM reminders r
       WHERE r.reminder_id = $1
         AND r.delivery_claim_token = $2
         AND r.delivery_generation = $3
         AND r.delivery_lease_until > CURRENT_TIMESTAMP
         AND r.status IN ('pending', 'failed')
         AND EXISTS (
           SELECT 1 FROM service_bookings b
           WHERE b.booking_id = r.booking_id
             AND b.status IN ('pending', 'confirmed')
         )
       FOR UPDATE`,
      [reminder.reminder_id, claimToken, reminder.delivery_generation],
    );
    if (claim.rowCount !== 1) {
      await client.query("ROLLBACK");
      return false;
    }

    const hours = reminder.reminder_type === "24_hours" ? 24 : 2;
    const inserted = await insertInAppNotificationSafe(client, {
      userId: reminder.user_id,
      title: "Booking Reminder (" + hours + " hours)",
      message: "Your " + reminder.package_name + " booking (" + reminder.booking_reference +
        ") for " + reminder.make + " " + reminder.model + " is coming up in " + hours + " hours.",
      type: "booking_reminder",
    });
    results.in_app = inserted ? "created" : "unavailable";
    await client.query(
      `UPDATE reminders
       SET channel_results = $4,
           delivery_lease_until = CURRENT_TIMESTAMP + ($5::int * INTERVAL '1 second')
       WHERE reminder_id = $1 AND delivery_claim_token = $2
         AND delivery_generation = $3`,
      [
        reminder.reminder_id,
        claimToken,
        reminder.delivery_generation,
        results,
        DELIVERY_LEASE_SECONDS,
      ],
    );
    await client.query("COMMIT");
    return true;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

async function releaseReminderClaim(
  reminder,
  claimToken,
  results,
  failedThisCycle,
) {
  const hasFailed = Object.values(results).includes("failed");
  const hasUnknown = Object.values(results).includes("unknown");
  const failed = hasFailed || hasUnknown;
  const retryCountAfterAttempt = reminder.retry_count + Number(failedThisCycle);
  const retryDelay = failedThisCycle && retryCountAfterAttempt < MAX_RETRIES
    ? RETRY_DELAY_SECONDS[retryCountAfterAttempt - 1]
    : null;
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const update = await client.query(
      `UPDATE reminders
       SET channel_results = $4,
           status = $5,
           retry_count = retry_count + $6::int,
           retry_after = CASE
             WHEN $6::int = 1 AND $7::int IS NOT NULL
               THEN CURRENT_TIMESTAMP + ($7::int * INTERVAL '1 second')
             WHEN $5::varchar = 'sent' THEN NULL
             ELSE retry_after
           END,
           sent_at = CASE WHEN $5::varchar = 'sent' THEN CURRENT_TIMESTAMP ELSE NULL END,
           delivery_claim_token = NULL,
           delivery_lease_until = NULL
       WHERE reminder_id = $1
         AND delivery_claim_token = $2
         AND delivery_generation = $3
         AND delivery_lease_until > CURRENT_TIMESTAMP
         AND status IN ('pending', 'failed')
       RETURNING reminder_id`,
      [
        reminder.reminder_id,
        claimToken,
        reminder.delivery_generation,
        results,
        failed ? "failed" : "sent",
        Number(failedThisCycle),
        retryDelay,
      ],
    );
    await client.query("COMMIT");
    return update.rowCount === 1;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

const processDueReminders = async () => {
  try {
    while (true) {
      const claimToken = crypto.randomUUID();
      const reminder = await claimDueReminder(claimToken);
      if (!reminder) break;

      const results = { ...reminder.channel_results };
      const retryEligible = reminder.retry_count < MAX_RETRIES &&
        (!reminder.retry_after || new Date(reminder.retry_after) <= new Date());
      let failedThisCycle = false;
      const payload = {
        ...reminder,
        fullName: reminder.full_name,
        reminderType: reminder.reminder_type,
        bookingReference: reminder.booking_reference,
        startTime: reminder.start_time,
        packageName: reminder.package_name,
      };

      const providers = [
        {
          channel: "email",
          enabled: process.env.BOOKING_EMAIL_ENABLED !== "false",
          send: async () => {
            await sendBookingReminder(payload);
            return true;
          },
        },
        {
          channel: "whatsapp",
          enabled: process.env.WHATSAPP_ENABLED === "true",
          send: async () => (await sendBookingWhatsAppReminder(payload)).sent,
        },
        {
          channel: "voice",
          enabled: process.env.VOICE_CALL_ENABLED === "true",
          send: async () => (await sendBookingVoiceCallReminder(payload)).called,
        },
      ];

      let claimOwned = true;
      for (const provider of providers) {
        const previousResult = results[provider.channel];
        const attempted = provider.enabled &&
          (!previousResult || previousResult === "failed") &&
          (previousResult !== "failed" || retryEligible);
        const persisted = await attemptProviderChannel(
          reminder,
          claimToken,
          results,
          provider.channel,
          provider.enabled,
          provider.send,
          retryEligible,
        );
        if (attempted && results[provider.channel] === "failed") {
          failedThisCycle = true;
        }
        if (!persisted) {
          claimOwned = false;
          break;
        }
      }

      if (!claimOwned) continue;
      if (!results.in_app) {
        claimOwned = await recordInAppNotification(
          reminder,
          claimToken,
          results,
        );
      }
      if (claimOwned) {
        await releaseReminderClaim(
          reminder,
          claimToken,
          results,
          failedThisCycle,
        );
      }
    }

    await scanAndAlertOwnerIssues();
  } catch (error) {
    console.error("Reminder scheduler error:", error.message);
  }
};

const startReminderScheduler = () => {
  if(process.env.WHATSAPP_ENABLED==='true') initWhatsApp();
  let lastRun=0;
  const tick=async()=>{
    const {getSetting}=require('../settings/settings.service');
    if(!await getSetting('agents.reminder.enabled')) return;
    const interval=await getSetting('agents.reminder.interval_minutes');
    if(Date.now()-lastRun<interval*60000)return;
    lastRun=Date.now();
    await processDueReminders();
    await require('../../jobs/maintenance.scheduler').processDueReminders();
  };
  const timer=setInterval(()=>tick().catch(()=>console.error('Reminder cycle failed.')),60000);
  timer.unref();
  return ()=>clearInterval(timer);
};

module.exports = {
  startReminderScheduler,
  processDueReminders,
  scanAndAlertOwnerIssues,
};
