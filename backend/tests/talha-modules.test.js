// Never run against a development or production database.
const crypto = require('node:crypto');
const {Pool}=require('pg');
const {spawnSync}=require('node:child_process');
const path=require('node:path');
if(!process.env.TEST_DATABASE_URL)throw new Error('TEST_DATABASE_URL is required.');
const testUrl=new URL(process.env.TEST_DATABASE_URL);
if(!testUrl.pathname.endsWith('_test'))throw new Error('Use a disposable *_test database.');
if(!['127.0.0.1','::1','[::1]'].includes(testUrl.hostname)||!testUrl.port||testUrl.port==='5432')throw new Error('Use a disposable PostgreSQL container bound to a non-default loopback port.');
const schema='talha_'+crypto.randomBytes(6).toString('hex');
const setup=new Pool({connectionString:process.env.TEST_DATABASE_URL});
Object.assign(process.env,{NODE_ENV:'test',DATABASE_URL:process.env.TEST_DATABASE_URL,PGHOST:testUrl.hostname,PGPORT:testUrl.port,PGUSER:decodeURIComponent(testUrl.username),PGPASSWORD:decodeURIComponent(testUrl.password),PGDATABASE:testUrl.pathname.slice(1),PGOPTIONS:`-c search_path=${schema}`,JWT_SECRET:crypto.randomBytes(32).toString('hex'),OTP_SECRET:crypto.randomBytes(32).toString('hex'),SETTINGS_ENCRYPTION_KEY:crypto.randomBytes(32).toString('hex'),MAIL_MODE:'test',REMINDERS_ENABLED:'false'});
const mail=require('../src/integrations/email.service');
let emailAttempts = 0, whatsappAttempts = 0, failEmail = false;
let emailError = null, emailGate = null, emailStarted = null;
mail.sendBookingReminder = async () => {
  emailAttempts++;
  if (emailGate) {
    emailStarted();
    await emailGate;
  }
  if (emailError) throw emailError;
  if (failEmail) throw new Error("Simulated SMTP rejection");
};
const whatsapp = require("../src/integrations/whatsapp.service");
whatsapp.initWhatsApp = () => {};
whatsapp.sendBookingWhatsAppReminder = async () => {
  if (++whatsappAttempts === 1) throw new Error("Simulated provider outage");
  return { sent: true };
};
process.env.VOICE_CALL_ENABLED = "false";
process.env.OWNER_ALERTS_ENABLED = "true";
mail.sendOwnerOperationalAlert=async()=>{};
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { createAccessToken } = require("../src/config/jwt");
const app = require("../src/app");
const pool = require("../src/config/db");
const { scanAndAlertOwnerIssues } = require("../src/modules/reminders/reminder.service");

let server;
let baseUrl;
let customer1UserId;
let customer2UserId;
let ownerUserId;
let customer1Token;
let customer2Token;
let ownerToken;

const createdServiceIds = [];
const createdPackageIds = [];
const createdBayIds = [];
const createdBookingIds = [];
const createdVehicleIds = [];
const createdCustomerIds = [];
const createdUserIds = [];

async function makeDueReminder(bookingId, reminderType = "24_hours") {
  const { rows: [reminder] } = await pool.query(
    `INSERT INTO reminders
       (booking_id, reminder_type, scheduled_at, status, alert_date)
     VALUES ($1, $2, CURRENT_TIMESTAMP, 'pending', CURRENT_DATE)
     ON CONFLICT (booking_id, reminder_type, alert_date)
     DO UPDATE SET
       scheduled_at = CURRENT_TIMESTAMP,
       status = 'pending',
       sent_at = NULL,
       retry_count = 0,
       retry_after = NULL,
       channel_results = '{}',
       delivery_generation = reminders.delivery_generation + 1,
       delivery_claim_token = NULL,
       delivery_lease_until = NULL
     RETURNING reminder_id`,
    [bookingId, reminderType],
  );
  return reminder.reminder_id;
}

const api = async (path, { method = "GET", token, body } = {}) => {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }

  return { status: res.status, body: json };
};

before(async () => {
  await setup.query(`CREATE SCHEMA ${schema}`);
  const migration=spawnSync(process.execPath,['database/migrate.js'],{cwd:path.join(__dirname,'..'),env:process.env,encoding:'utf8'});
  assert.equal(migration.status,0,migration.stdout+migration.stderr);
  process.env.WORKSHOP_LATITUDE = process.env.WORKSHOP_LATITUDE || "33.6844";
  process.env.WORKSHOP_LONGITUDE = process.env.WORKSHOP_LONGITUDE || "73.0479";
  process.env.PICKUP_FEE_PER_KM = process.env.PICKUP_FEE_PER_KM || "50";

  await new Promise((resolve) => {
    server = app.listen(0, () => {
      const { port } = server.address();
      baseUrl = `http://127.0.0.1:${port}`;
      resolve();
    });
  });

  const rolesRes = await pool.query("SELECT id, name FROM roles WHERE name IN ('customer', 'owner')");
  const roleMap = Object.fromEntries(rolesRes.rows.map((r) => [r.name, r.id]));

  const stamp = Date.now();
  const u1 = await pool.query(
    `INSERT INTO users (full_name, email, phone, password_hash, role_id, status)
     VALUES ($1, $2, $3, 'test_hash', $4, 'active') RETURNING id`,
    ["Test Customer One", `talha_test_c1_${stamp}@example.com`, "03001111111", roleMap.customer]
  );
  customer1UserId = u1.rows[0].id;
  createdUserIds.push(customer1UserId);

  const u2 = await pool.query(
    `INSERT INTO users (full_name, email, phone, password_hash, role_id, status)
     VALUES ($1, $2, $3, 'test_hash', $4, 'active') RETURNING id`,
    ["Test Customer Two", `talha_test_c2_${stamp}@example.com`, "03002222222", roleMap.customer]
  );
  customer2UserId = u2.rows[0].id;
  createdUserIds.push(customer2UserId);

  const uOwner = await pool.query(
    `INSERT INTO users (full_name, email, phone, password_hash, role_id, status)
     VALUES ($1, $2, $3, 'test_hash', $4, 'active') RETURNING id`,
    ["Test Workshop Owner", `talha_test_owner_${stamp}@example.com`, "03003333333", roleMap.owner]
  );
  ownerUserId = uOwner.rows[0].id;
  createdUserIds.push(ownerUserId);

  customer1Token = createAccessToken({ id: customer1UserId, role: "customer", token_version: 0 });
  customer2Token = createAccessToken({ id: customer2UserId, role: "customer", token_version: 0 });
  ownerToken = createAccessToken({ id: ownerUserId, role: "owner", token_version: 0 });
});

after(async () => {
  if(server)await new Promise(r=>server.close(r));
  await pool.end();
  await setup.query(`DROP SCHEMA IF EXISTS ${schema} CASCADE`);
  await setup.end();
});

test("1. Swagger API docs endpoint is accessible", async () => {
  const res = await fetch(`${baseUrl}/api-docs/`);
  assert.equal(res.status, 200);
});

test("2. Authentication and validation guard checks", async () => {
  const unauth = await api("/api/customers/me");
  assert.equal(unauth.status, 401);

  const badVehicle = await api("/api/vehicles", {
    method: "POST",
    token: customer1Token,
    body: { make: "", year: 1500 },
  });
  assert.equal(badVehicle.status, 400);
});

test("3. Customer Profile CRUD", async () => {
  const createRes = await api("/api/customers/me", {
    method: "POST",
    token: customer1Token,
    body: { address: "Street 5, F-10", city: "Islamabad" },
  });
  assert.equal(createRes.status, 201);
  createdCustomerIds.push(createRes.body.data.customer_id);

  const dupRes = await api("/api/customers/me", {
    method: "POST",
    token: customer1Token,
    body: { address: "Duplicate", city: "Lahore" },
  });
  assert.equal(dupRes.status, 409);

  const getRes = await api("/api/customers/me", { token: customer1Token });
  assert.equal(getRes.status, 200);
  assert.equal(getRes.body.data.city, "Islamabad");

  const patchRes = await api("/api/customers/me", {
    method: "PATCH",
    token: customer1Token,
    body: { city: "Rawalpindi" },
  });
  assert.equal(patchRes.status, 200);
  assert.equal(patchRes.body.data.city, "Rawalpindi");

  const c2Res = await api("/api/customers/me", {
    method: "POST",
    token: customer2Token,
    body: { address: "G-11", city: "Islamabad" },
  });
  assert.equal(c2Res.status, 201);
  createdCustomerIds.push(c2Res.body.data.customer_id);
});

test("4. Vehicle CRUD, duplicate plate check, ownership isolation, and soft delete", async () => {
  const plate1 = `TST-${Date.now().toString().slice(-5)}`;
  const v1 = await api("/api/vehicles", {
    method: "POST",
    token: customer1Token,
    body: { make: "Toyota", model: "Corolla", year: 2021, plate_no: plate1, fuel_type: "Petrol", mileage: 25000 },
  });
  assert.equal(v1.status, 201);
  const vehicleId1 = v1.body.data.vehicle_id;
  createdVehicleIds.push(vehicleId1);

  const dupPlate = await api("/api/vehicles", {
    method: "POST",
    token: customer1Token,
    body: { make: "Toyota", model: "Corolla", year: 2021, plate_no: plate1.toLowerCase() },
  });
  assert.equal(dupPlate.status, 409);

  const otherUpdate = await api(`/api/vehicles/${vehicleId1}`, {
    method: "PATCH",
    token: customer2Token,
    body: { mileage: 99999 },
  });
  assert.equal(otherUpdate.status, 404);

  const ownUpdate = await api(`/api/vehicles/${vehicleId1}`, {
    method: "PATCH",
    token: customer1Token,
    body: { mileage: 26500 },
  });
  assert.equal(ownUpdate.status, 200);
  assert.equal(ownUpdate.body.data.mileage, 26500);

  const vTemp = await api("/api/vehicles", {
    method: "POST",
    token: customer1Token,
    body: { make: "Honda", model: "Civic", year: 2020, plate_no: `DEL-${Date.now().toString().slice(-5)}` },
  });
  assert.equal(vTemp.status, 201);
  createdVehicleIds.push(vTemp.body.data.vehicle_id);

  const delRes = await api(`/api/vehicles/${vTemp.body.data.vehicle_id}`, {
    method: "DELETE",
    token: customer1Token,
  });
  assert.equal(delRes.status, 200);
});

test("5. Services, Service Packages, and Workshop Bays", async () => {
  const s1 = await api("/api/services", {
    method: "POST",
    token: ownerToken,
    body: { name: `Test Oil Service ${Date.now()}`, description: "Full synthetic", price: 4000, duration: 30 },
  });
  assert.equal(s1.status, 201);
  const serviceId = s1.body.data.service_id;
  createdServiceIds.push(serviceId);

  const pkg = await api("/api/packages", {
    method: "POST",
    token: ownerToken,
    body: {
      name: `Test Maintenance Pkg ${Date.now()}`,
      description: "Oil + Inspection",
      price: 6500,
      duration: 60,
      serviceIds: [serviceId],
    },
  });
  assert.equal(pkg.status, 201);
  createdPackageIds.push(pkg.body.data.package_id);

  const bay = await api("/api/bays", {
    method: "POST",
    token: ownerToken,
    body: { name: `Test-Bay-${Date.now()}`, description: "Automated test bay" },
  });
  assert.equal(bay.status, 201);
  createdBayIds.push(bay.body.data.bay_id);
});

test("6. Slots, Booking Creation, Maintenance History, Pickup Estimate & Request, Reschedule, Job Card Lock & Cancel", async () => {
  const vehicleId = createdVehicleIds[0];
  const packageId = createdPackageIds[0];

  const futureDate = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const yyyy = futureDate.getUTCFullYear();
  const mm = String(futureDate.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(futureDate.getUTCDate()).padStart(2, "0");
  const dateStr = `${yyyy}-${mm}-${dd}`;

  const slotsRes = await api(`/api/bookings/available-slots?date=${dateStr}&packageId=${packageId}`, {
    token: customer1Token,
  });
  assert.equal(slotsRes.status, 200);
  assert.ok(Array.isArray(slotsRes.body.data) && slotsRes.body.data.length > 0);

  const chosenSlot = slotsRes.body.data[0].startTime;

  const bookingRes = await api("/api/bookings", {
    method: "POST",
    token: customer1Token,
    body: { vehicleId, packageId, startTime: chosenSlot },
  });
  assert.equal(bookingRes.status, 201);
  const bookingId = bookingRes.body.data.booking_id;
  createdBookingIds.push(bookingId);

  // Verify 24_hours and 2_hours reminders were created
  const remRows = await pool.query("SELECT reminder_type, status FROM reminders WHERE booking_id = $1", [bookingId]);
  assert.equal(remRows.rows.length, 2);

  // Verify active booking prevents vehicle deletion
  const blockedDelete = await api(`/api/vehicles/${vehicleId}`, {
    method: "DELETE",
    token: customer1Token,
  });
  assert.equal(blockedDelete.status, 400);

  // Verify vehicle maintenance history for customer and owner, and blocked for other customer
  const historyOwner = await api(`/api/vehicles/${vehicleId}/history`, { token: customer1Token });
  assert.equal(historyOwner.status, 200);
  assert.equal(historyOwner.body.data.records.length, 1);

  const historyWorkshopOwner = await api(`/api/vehicles/${vehicleId}/history`, { token: ownerToken });
  assert.equal(historyWorkshopOwner.status, 200);

  const historyStranger = await api(`/api/vehicles/${vehicleId}/history`, { token: customer2Token });
  assert.equal(historyStranger.status, 404);

  // Verify pickup fee estimation and pickup creation
  const estRes = await api("/api/pickups/estimate", {
    method: "POST",
    token: customer1Token,
    body: { latitude: 33.7104, longitude: 73.0405 },
  });
  assert.equal(estRes.status, 200);
  assert.ok(estRes.body.data.distance_km > 0);
  assert.ok(estRes.body.data.pickup_fee > 0);

  const pickupRes = await api("/api/pickups", {
    method: "POST",
    token: customer1Token,
    body: { bookingId, address: "F-8 Markaz, Islamabad", latitude: 33.7104, longitude: 73.0405 },
  });
  assert.equal(pickupRes.status, 201);

  // Reschedule booking
  const nextSlot = slotsRes.body.data[1].startTime;
  const reschedRes = await api(`/api/bookings/${bookingId}`, {
    method: "PATCH",
    token: customer1Token,
    body: { startTime: nextSlot },
  });
  assert.equal(reschedRes.status, 200);

  // Lock booking via job_card_created = true and verify modification is blocked
  await pool.query("UPDATE service_bookings SET job_card_created = TRUE WHERE booking_id = $1", [bookingId]);
  const lockedPatch = await api(`/api/bookings/${bookingId}`, {
    method: "PATCH",
    token: customer1Token,
    body: { startTime: chosenSlot },
  });
  assert.equal(lockedPatch.status, 400);

  // Unlock and cancel booking, verify reminders become cancelled
  await pool.query("UPDATE service_bookings SET job_card_created = FALSE WHERE booking_id = $1", [bookingId]);
  const cancelRes = await api(`/api/bookings/${bookingId}`, {
    method: "DELETE",
    token: customer1Token,
  });
  assert.equal(cancelRes.status, 200);

  const remAfterCancel = await pool.query("SELECT status FROM reminders WHERE booking_id = $1", [bookingId]);
  assert.ok(remAfterCancel.rows.every((r) => r.status === "cancelled"));
});

test("7. Reminder Agent detects delayed jobs and unconfirmed bookings", async () => {
  const customerId = createdCustomerIds[0];
  const vehicleId = createdVehicleIds[0];
  const packageId = createdPackageIds[0];
  const bayId = createdBayIds[0];

  // Insert an overdue confirmed booking (delayed job) and an upcoming pending booking (unconfirmed)
  const delayedBooking = await pool.query(
    `INSERT INTO service_bookings (booking_reference, customer_id, vehicle_id, package_id, bay_id, start_time, end_time, status)
     VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP - INTERVAL '3 hours', CURRENT_TIMESTAMP - INTERVAL '1 hour', 'confirmed')
     RETURNING booking_id`,
    [`BK-DLY-${Date.now().toString().slice(-4)}`, customerId, vehicleId, packageId, bayId]
  );
  createdBookingIds.push(delayedBooking.rows[0].booking_id);

  const unconfirmedBooking = await pool.query(
    `INSERT INTO service_bookings (booking_reference, customer_id, vehicle_id, package_id, bay_id, start_time, end_time, status)
     VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP + INTERVAL '30 minutes', CURRENT_TIMESTAMP + INTERVAL '90 minutes', 'pending')
     RETURNING booking_id`,
    [`BK-UNC-${Date.now().toString().slice(-4)}`, customerId, vehicleId, packageId, bayId]
  );
  createdBookingIds.push(unconfirmedBooking.rows[0].booking_id);

  const alertSummary = await scanAndAlertOwnerIssues();
  assert.ok(alertSummary.delayedAlerts >= 1);
  assert.ok(alertSummary.unconfirmedAlerts >= 1);
});

test("8. Booking reminders retry only failed channels on later cycles", async () => {
  const { startReminderScheduler, processDueReminders } = require("../src/modules/reminders/reminder.service");
  process.env.BOOKING_EMAIL_ENABLED = "true";
  process.env.WHATSAPP_ENABLED = "true";
  const { rows: [entry] } = await pool.query(
    `INSERT INTO reminders(booking_id, reminder_type, scheduled_at)
     VALUES ($1, '2_hours', CURRENT_TIMESTAMP) RETURNING reminder_id`,
    [createdBookingIds.at(-1)]
  );
  const read = async () => (await pool.query(
    "SELECT * FROM reminders WHERE reminder_id=$1", [entry.reminder_id]
  )).rows[0];
  const timed = process.env.TEST_REAL_REMINDER_TIMER === "true";
  let stop;
  async function cycle(status) {
    if (!timed) return processDueReminders();
    const deadline = Date.now() + 75000;
    while (Date.now() < deadline && (await read()).status !== status)
      await new Promise(resolve => setTimeout(resolve, 500));
  }
  try {
    if (timed) {
      await pool.query(`INSERT INTO system_settings(key,is_secret,value) VALUES
        ('agents.reminder.enabled',false,'true'), ('agents.reminder.interval_minutes',false,'1')
        ON CONFLICT (key) DO UPDATE SET value=EXCLUDED.value`);
      stop = startReminderScheduler();
    }
    await cycle("failed");
    const first = await read();
    assert.equal(first.status, "failed");
    assert.equal(first.retry_count, 1);
    assert.equal(first.sent_at, null);
    assert.deepEqual(first.channel_results, {
      email: "accepted", whatsapp: "failed", voice: "disabled", in_app: "created"
    });
    await pool.query(
      "UPDATE reminders SET retry_after=CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE reminder_id=$1",
      [entry.reminder_id],
    );
    await cycle("sent");
    await processDueReminders();
    const final = await read();
    assert.equal(final.status, "sent");
    assert.ok(final.sent_at);
    assert.equal(final.channel_results.whatsapp, "accepted");
    assert.equal(emailAttempts, 1);
    assert.equal(whatsappAttempts, 2);
    const notifications = await pool.query("SELECT id FROM notifications WHERE type='booking_reminder'");
    assert.equal(notifications.rowCount, 1);
  } finally {
    stop?.();
    process.env.WHATSAPP_ENABLED = "false";
  }
});

test("9. Stop after three failed email attempts and clear results on reschedule", async () => {
  const { processDueReminders } = require("../src/modules/reminders/reminder.service");
  const { upsertBookingReminders } = require("../src/modules/bookings/booking.repository");
  const bookingId = createdBookingIds.at(-1);
  const later = new Date(Date.now() + 48 * 3600000);
  const before = emailAttempts;
  failEmail = true;
  process.env.WHATSAPP_ENABLED = "false";
  process.env.OWNER_ALERTS_ENABLED = "false";
  await upsertBookingReminders(pool, bookingId, later);
  const { rows: [fresh] } = await pool.query(
    "UPDATE reminders SET scheduled_at=now() WHERE booking_id=$1 AND reminder_type='2_hours' RETURNING *",
    [bookingId]
  );
  assert.deepEqual(fresh.channel_results, {});
  assert.equal(fresh.retry_count, 0);
  assert.equal(fresh.sent_at, null);
  for (let cycle = 0; cycle < 4; cycle++) {
    if (cycle > 0) {
      await pool.query(
        "UPDATE reminders SET retry_after=CURRENT_TIMESTAMP - INTERVAL '1 second' WHERE booking_id=$1 AND reminder_type='2_hours'",
        [bookingId],
      );
    }
    await processDueReminders();
  }
  const { rows: [failed] } = await pool.query("SELECT * FROM reminders WHERE reminder_id=$1", [fresh.reminder_id]);
  assert.equal(failed.status, "failed");
  assert.equal(failed.retry_count, 3);
  assert.equal(failed.channel_results.email, "failed");
  assert.equal(failed.channel_results.whatsapp, "disabled");
  assert.equal(emailAttempts - before, 3);
});

test("10. Both offsets deliver in-app and mock email once and ignore cancelled bookings",async()=>{
 const {processDueReminders}=require('../src/modules/reminders/reminder.service');
 const {upsertBookingReminders}=require('../src/modules/bookings/booking.repository');
 const id=createdBookingIds.at(-1);
 failEmail=false;
 const before=emailAttempts;
 const at=new Date(Date.now()+48*3600000);
 await upsertBookingReminders(pool,id,at);
 const due=await pool.query('SELECT * FROM reminders WHERE booking_id=$1 AND status=\'pending\' AND reminder_type IN (\'24_hours\',\'2_hours\')',[id]);
 assert.deepEqual(due.rows.map(r=>(+at-+new Date(r.scheduled_at))/3600000).sort((a,b)=>a-b),[2,24]);
 await pool.query('UPDATE reminders SET scheduled_at=now() WHERE reminder_id=ANY($1)',[due.rows.map(r=>r.reminder_id)]);
 await processDueReminders();await processDueReminders();
 assert.equal(emailAttempts-before,2);
 for(const r of (await pool.query('SELECT * FROM reminders WHERE reminder_id=ANY($1)',[due.rows.map(r=>r.reminder_id)])).rows){
   assert.equal(r.channel_results.email,'accepted');
   assert.equal(r.channel_results.in_app,'created');
 }
 await pool.query("UPDATE service_bookings SET status='cancelled' WHERE booking_id=$1",[id]);
 await pool.query("UPDATE reminders SET status='pending',channel_results='{}',scheduled_at=now(),retry_after=NULL,delivery_claim_token=NULL,delivery_lease_until=NULL WHERE booking_id=$1",[id]);
 await processDueReminders();
 assert.equal(emailAttempts-before,2);
 assert.equal((await pool.query("SELECT count(*)::int AS n FROM reminders WHERE booking_id=$1 AND channel_results<>'{}'",[id])).rows[0].n,0);
});

test("11. Concurrent reminder workers claim once and release booking row locks before sending", async () => {
  const { processDueReminders } = require("../src/modules/reminders/reminder.service");
  const previousOwnerAlerts = process.env.OWNER_ALERTS_ENABLED;
  const previousEmailEnabled = process.env.BOOKING_EMAIL_ENABLED;
  const previousWhatsAppEnabled = process.env.WHATSAPP_ENABLED;
  const previousVoiceEnabled = process.env.VOICE_CALL_ENABLED;
  process.env.OWNER_ALERTS_ENABLED = "false";
  process.env.BOOKING_EMAIL_ENABLED = "true";
  process.env.WHATSAPP_ENABLED = "false";
  process.env.VOICE_CALL_ENABLED = "false";
  const { rows: [booking] } = await pool.query(
    "SELECT booking_id FROM service_bookings WHERE status IN ('pending','confirmed') ORDER BY booking_id DESC LIMIT 1",
  );
  assert.ok(booking);
  const reminderId = await makeDueReminder(booking.booking_id);
  let release;
  let started;
  emailGate = new Promise((resolve) => { release = resolve; });
  const providerStarted = new Promise((resolve) => { started = resolve; });
  emailStarted = started;
  const before = emailAttempts;
  let bookingUpdate;
  let firstWorker;
  try {
    firstWorker = processDueReminders();
    await providerStarted;
    const secondWorker = processDueReminders();
    await secondWorker;
    assert.equal(emailAttempts - before, 1);

    let updateFinished = false;
    bookingUpdate = pool.query(
      "UPDATE service_bookings SET updated_at=CURRENT_TIMESTAMP WHERE booking_id=$1",
      [booking.booking_id],
    ).then(() => { updateFinished = true; });
    await Promise.race([
      bookingUpdate,
      new Promise((resolve) => setTimeout(resolve, 1000)),
    ]);
    assert.equal(updateFinished, true, "booking row remained locked during provider call");
  } finally {
    release?.();
    if (firstWorker) await firstWorker;
    if (bookingUpdate) await bookingUpdate;
    emailGate = null;
    emailStarted = null;
    if (previousOwnerAlerts === undefined) delete process.env.OWNER_ALERTS_ENABLED;
    else process.env.OWNER_ALERTS_ENABLED = previousOwnerAlerts;
    if (previousEmailEnabled === undefined) delete process.env.BOOKING_EMAIL_ENABLED;
    else process.env.BOOKING_EMAIL_ENABLED = previousEmailEnabled;
    if (previousWhatsAppEnabled === undefined) delete process.env.WHATSAPP_ENABLED;
    else process.env.WHATSAPP_ENABLED = previousWhatsAppEnabled;
    if (previousVoiceEnabled === undefined) delete process.env.VOICE_CALL_ENABLED;
    else process.env.VOICE_CALL_ENABLED = previousVoiceEnabled;
  }

  const { rows: [result] } = await pool.query(
    "SELECT * FROM reminders WHERE reminder_id=$1",
    [reminderId],
  );
  assert.equal(emailAttempts - before, 1);
  assert.equal(result.status, "sent");
  assert.equal(result.channel_results.email, "accepted");
  assert.equal(result.delivery_claim_token, null);
  assert.equal(result.delivery_lease_until, null);
});

test("12. Ambiguous provider timeouts are recorded and never automatically resent", async () => {
  const { processDueReminders } = require("../src/modules/reminders/reminder.service");
  const previousOwnerAlerts = process.env.OWNER_ALERTS_ENABLED;
  const previousWhatsAppEnabled = process.env.WHATSAPP_ENABLED;
  const previousVoiceEnabled = process.env.VOICE_CALL_ENABLED;
  process.env.OWNER_ALERTS_ENABLED = "false";
  process.env.WHATSAPP_ENABLED = "false";
  process.env.VOICE_CALL_ENABLED = "false";
  const { rows: [booking] } = await pool.query(
    "SELECT booking_id FROM service_bookings WHERE status IN ('pending','confirmed') ORDER BY booking_id DESC LIMIT 1",
  );
  const reminderId = await makeDueReminder(booking.booking_id);
  const before = emailAttempts;
  emailError = Object.assign(new Error("synthetic timeout"), { code: "ETIMEDOUT" });
  try {
    await processDueReminders();
    let { rows: [result] } = await pool.query(
      "SELECT * FROM reminders WHERE reminder_id=$1",
      [reminderId],
    );
    assert.equal(result.status, "failed");
    assert.equal(result.channel_results.email, "unknown");
    assert.equal(result.retry_count, 0);
    assert.equal(result.retry_after, null);

    emailError = null;
    await processDueReminders();
    result = (await pool.query(
      "SELECT * FROM reminders WHERE reminder_id=$1",
      [reminderId],
    )).rows[0];
    assert.equal(result.channel_results.email, "unknown");
    assert.equal(emailAttempts - before, 1);
  } finally {
    emailError = null;
    if (previousOwnerAlerts === undefined) delete process.env.OWNER_ALERTS_ENABLED;
    else process.env.OWNER_ALERTS_ENABLED = previousOwnerAlerts;
    if (previousWhatsAppEnabled === undefined) delete process.env.WHATSAPP_ENABLED;
    else process.env.WHATSAPP_ENABLED = previousWhatsAppEnabled;
    if (previousVoiceEnabled === undefined) delete process.env.VOICE_CALL_ENABLED;
    else process.env.VOICE_CALL_ENABLED = previousVoiceEnabled;
  }
});

test("13. Expired in-flight claims become unknown instead of replaying the provider call", async () => {
  const { processDueReminders } = require("../src/modules/reminders/reminder.service");
  const previousOwnerAlerts = process.env.OWNER_ALERTS_ENABLED;
  const previousEmailEnabled = process.env.BOOKING_EMAIL_ENABLED;
  const previousWhatsAppEnabled = process.env.WHATSAPP_ENABLED;
  const previousVoiceEnabled = process.env.VOICE_CALL_ENABLED;
  process.env.OWNER_ALERTS_ENABLED = "false";
  process.env.BOOKING_EMAIL_ENABLED = "true";
  process.env.WHATSAPP_ENABLED = "false";
  process.env.VOICE_CALL_ENABLED = "false";
  const { rows: [booking] } = await pool.query(
    "SELECT booking_id FROM service_bookings WHERE status IN ('pending','confirmed') ORDER BY booking_id DESC LIMIT 1",
  );
  const reminderId = await makeDueReminder(booking.booking_id);
  const before = emailAttempts;
  await pool.query(
    `UPDATE reminders
     SET channel_results=$2,
         delivery_claim_token=$3::uuid,
         delivery_lease_until=CURRENT_TIMESTAMP - INTERVAL '1 second'
     WHERE reminder_id=$1`,
    [
      reminderId,
      { email: "sending", whatsapp: "disabled", voice: "disabled", in_app: "created" },
      crypto.randomUUID(),
    ],
  );

  try {
    await processDueReminders();
  } finally {
    if (previousOwnerAlerts === undefined) delete process.env.OWNER_ALERTS_ENABLED;
    else process.env.OWNER_ALERTS_ENABLED = previousOwnerAlerts;
    if (previousEmailEnabled === undefined) delete process.env.BOOKING_EMAIL_ENABLED;
    else process.env.BOOKING_EMAIL_ENABLED = previousEmailEnabled;
    if (previousWhatsAppEnabled === undefined) delete process.env.WHATSAPP_ENABLED;
    else process.env.WHATSAPP_ENABLED = previousWhatsAppEnabled;
    if (previousVoiceEnabled === undefined) delete process.env.VOICE_CALL_ENABLED;
    else process.env.VOICE_CALL_ENABLED = previousVoiceEnabled;
  }

  const { rows: [result] } = await pool.query(
    "SELECT * FROM reminders WHERE reminder_id=$1",
    [reminderId],
  );
  assert.equal(result.status, "failed");
  assert.equal(result.channel_results.email, "unknown");
  assert.equal(result.retry_count, 0);
  assert.equal(result.delivery_claim_token, null);
  assert.equal(emailAttempts - before, 0);
});

test("14. Rescheduling an in-flight reminder preserves its unknown provider outcome", async () => {
  const { processDueReminders } = require("../src/modules/reminders/reminder.service");
  const { upsertBookingReminders } = require("../src/modules/bookings/booking.repository");
  const previousOwnerAlerts = process.env.OWNER_ALERTS_ENABLED;
  const previousEmailEnabled = process.env.BOOKING_EMAIL_ENABLED;
  const previousWhatsAppEnabled = process.env.WHATSAPP_ENABLED;
  const previousVoiceEnabled = process.env.VOICE_CALL_ENABLED;
  process.env.OWNER_ALERTS_ENABLED = "false";
  process.env.BOOKING_EMAIL_ENABLED = "true";
  process.env.WHATSAPP_ENABLED = "false";
  process.env.VOICE_CALL_ENABLED = "false";
  let release;
  let providerStarted;
  const started = new Promise((resolve) => { providerStarted = resolve; });
  emailGate = new Promise((resolve) => { release = resolve; });
  emailStarted = providerStarted;
  const before = emailAttempts;
  let reminderId;
  let firstWorker;

  try {
    const { rows: [booking] } = await pool.query(
      "SELECT booking_id FROM service_bookings WHERE status IN ('pending','confirmed') ORDER BY booking_id DESC LIMIT 1",
    );
    assert.ok(booking);
    reminderId = await makeDueReminder(booking.booking_id);
    firstWorker = processDueReminders();
    await started;
    await upsertBookingReminders(
      pool,
      booking.booking_id,
      new Date(Date.now() + 48 * 60 * 60 * 1000),
    );
    const { rows: [rescheduled] } = await pool.query(
      "SELECT channel_results FROM reminders WHERE reminder_id=$1",
      [reminderId],
    );
    assert.equal(rescheduled.channel_results.email, "unknown");
  } finally {
    release?.();
    if (firstWorker) await firstWorker;
    emailGate = null;
    emailStarted = null;
    if (previousOwnerAlerts === undefined) delete process.env.OWNER_ALERTS_ENABLED;
    else process.env.OWNER_ALERTS_ENABLED = previousOwnerAlerts;
    if (previousEmailEnabled === undefined) delete process.env.BOOKING_EMAIL_ENABLED;
    else process.env.BOOKING_EMAIL_ENABLED = previousEmailEnabled;
    if (previousWhatsAppEnabled === undefined) delete process.env.WHATSAPP_ENABLED;
    else process.env.WHATSAPP_ENABLED = previousWhatsAppEnabled;
    if (previousVoiceEnabled === undefined) delete process.env.VOICE_CALL_ENABLED;
    else process.env.VOICE_CALL_ENABLED = previousVoiceEnabled;
  }

  await pool.query(
    `UPDATE reminders
     SET scheduled_at=CURRENT_TIMESTAMP,
         delivery_lease_until=CURRENT_TIMESTAMP - INTERVAL '1 second'
     WHERE reminder_id=$1`,
    [reminderId],
  );
  await processDueReminders();
  const { rows: [result] } = await pool.query(
    "SELECT * FROM reminders WHERE reminder_id=$1",
    [reminderId],
  );
  assert.equal(result.status, "failed");
  assert.equal(result.channel_results.email, "unknown");
  assert.equal(result.retry_count, 0);
  assert.equal(emailAttempts - before, 1);
});
