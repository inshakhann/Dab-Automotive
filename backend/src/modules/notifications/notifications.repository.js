const pool = require("../../config/db");

async function insertNotification({ userId, type, title, message }) {
  const result = await pool.query(
    `INSERT INTO notifications (user_id, type, title, message)
     VALUES ($1, $2, $3, $4)
     RETURNING id, user_id, type, title, message, is_read, created_at`,
    [userId, type, title, message]
  );
  return result.rows[0];
}

async function findUserNotifications(userId, limit = 30,offset=0) {
  const [listRes, unreadRes] = await Promise.all([
    pool.query(
      `SELECT id, type, title, message, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC,id DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit,offset]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS unread_count
       FROM notifications
       WHERE user_id = $1 AND is_read = FALSE`,
      [userId]
    ),
  ]);

  return {
    unreadCount: unreadRes.rows[0].unread_count,
    notifications: listRes.rows,
  };
}

async function updateNotificationRead(notificationId, userId) {
  const result = await pool.query(
    `UPDATE notifications
     SET is_read = TRUE
     WHERE id = $1 AND user_id = $2
     RETURNING id, type, title, message, is_read, created_at`,
    [notificationId, userId]
  );
  return result.rows[0] || null;
}

async function updateAllUserNotificationsRead(userId) {
  const result = await pool.query(
    `UPDATE notifications
     SET is_read = TRUE
     WHERE user_id = $1 AND is_read = FALSE`,
    [userId]
  );
  return result.rowCount;
}

async function deleteNotificationById(notificationId, userId) {
  const result = await pool.query(
    `DELETE FROM notifications
     WHERE id = $1 AND user_id = $2
     RETURNING id`,
    [notificationId, userId]
  );
  return result.rows[0] || null;
}

module.exports = {
  insertNotification,
  findUserNotifications,
  updateNotificationRead,
  updateAllUserNotificationsRead,
  deleteNotificationById,
};