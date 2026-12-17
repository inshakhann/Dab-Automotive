const notificationsRepo = require("./notifications.repository");

async function createNotification({ userId, type, title, message }) {
  return notificationsRepo.insertNotification({
    userId,
    type,
    title,
    message,
  });
}

async function listUserNotifications(userId, limit = 30,offset=0) {
  return notificationsRepo.findUserNotifications(userId, limit,offset);
}

async function markNotificationRead(notificationId, userId) {
  const updated = await notificationsRepo.updateNotificationRead(
    notificationId,
    userId
  );

  if (!updated) {
    const err = new Error("Notification not found");
    err.status = 404;
    throw err;
  }

  return updated;
}

async function markAllRead(userId) {
  const updatedCount = await notificationsRepo.updateAllUserNotificationsRead(
    userId
  );
  return { updatedCount };
}

async function deleteNotification(notificationId, userId) {
  const deleted = await notificationsRepo.deleteNotificationById(
    notificationId,
    userId
  );

  if (!deleted) {
    const err = new Error("Notification not found");
    err.status = 404;
    throw err;
  }

  return deleted;
}

module.exports = {
  createNotification,
  listUserNotifications,
  markNotificationRead,
  markAllRead,
  deleteNotification,
};