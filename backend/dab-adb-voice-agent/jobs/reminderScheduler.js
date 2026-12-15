const cron = require('node-cron');
const { getPendingBookings } = require('../data/mockBookings');
const { checkDeviceConnection, makeReminderCall, getCallBusyStatus } = require('../services/adbCallService');

const CRON_SCHEDULE = process.env.CRON_SCHEDULE || '*/5 * * * *';
let isBatchRunning = false;

async function processPendingReminders() {
  if (isBatchRunning || getCallBusyStatus()) {
    console.log('[CRON] Skipping cycle: a call batch is already running.');
    return;
  }

  const pending = getPendingBookings();
  if (pending.length === 0) {
    console.log('[CRON] No pending bookings require reminders.');
    return;
  }

  const device = await checkDeviceConnection();
  if (!device.connected) {
    console.warn(`[CRON] Skipping batch: ${device.message}`);
    return;
  }

  isBatchRunning = true;
  console.log(`[CRON] Found ${pending.length} pending booking(s). Processing sequentially...`);

  try {
    for (const booking of pending) {
      try {
        await makeReminderCall(booking);
      } catch (err) {
        console.error(`[CRON] Call failed for ${booking.id}:`, err.message);
      }
    }
  } finally {
    isBatchRunning = false;
  }
}

function startReminderScheduler() {
  console.log(`[CRON] Reminder scheduler initialized with schedule: "${CRON_SCHEDULE}"`);
  cron.schedule(CRON_SCHEDULE, () => {
    console.log(`[CRON] Running scheduled reminder check at ${new Date().toISOString()}`);
    processPendingReminders();
  });
}

module.exports = {
  startReminderScheduler,
  processPendingReminders
};
