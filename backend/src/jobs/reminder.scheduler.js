const cron = require("node-cron");
const agentsRepo = require("../modules/agents/agents.repository");
const { createNotification } = require("../modules/notifications/notifications.service");

async function processDueReminders() {
  try {
    const dueReminders = await agentsRepo.findDuePendingReminders();
    for (const reminder of dueReminders) {
      await createNotification({
        userId: reminder.user_id,
        type: "SERVICE_REMINDER",
        title: `Maintenance Due: ${reminder.service_type}`,
        message: `Your vehicle (${reminder.vehicle_info || "Registered Vehicle"}) is due for ${reminder.service_type} on ${reminder.due_date}.`,
      });
      await agentsRepo.markReminderTriggered(reminder.id);
    }
    if (dueReminders.length > 0) {
      console.log(`[ReminderScheduler] Processed ${dueReminders.length} due reminder(s).`);
    }
  } catch (err) {
    console.error("[ReminderScheduler] Error processing reminders:", err.message);
  }
}

function startReminderScheduler() {
  // Runs every day at 09:00 AM
  cron.schedule("0 9 * * *", () => {
    processDueReminders();
  });
  console.log("[ReminderScheduler] Cron job initialized (daily at 09:00 AM).");
}

module.exports = { startReminderScheduler, processDueReminders };