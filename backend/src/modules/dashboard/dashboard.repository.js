const pool = require("../../config/db");

async function getCustomerDashboardSummary(userId) {
  const [
    userRes,
    unreadNotifRes,
    recentNotifsRes,
    recentReviewsRes,
    remindersRes,
    conversationsRes,
  ] = await Promise.all([
    pool.query(
      `SELECT id, name, email, role, created_at
       FROM users
       WHERE id = $1`,
      [userId]
    ),
    pool.query(
      `SELECT COUNT(*)::int AS unread_count
       FROM notifications
       WHERE user_id = $1 AND is_read = FALSE`,
      [userId]
    ),
    pool.query(
      `SELECT id, type, title, message, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [userId]
    ),
    pool.query(
      `SELECT id, rating, comment, sentiment_label, created_at
       FROM reviews
       WHERE user_id = $1
       ORDER BY created_at DESC
       LIMIT 5`,
      [userId]
    ),
    pool.query(
      `SELECT id, vehicle_info, service_type, due_date, status, notes
       FROM service_reminders
       WHERE user_id = $1 AND status = 'PENDING'
       ORDER BY due_date ASC
       LIMIT 5`,
      [userId]
    ),
    pool.query(
      `SELECT id, agent_type, state, updated_at
       FROM agent_conversations
       WHERE user_id = $1
       ORDER BY updated_at DESC
       LIMIT 5`,
      [userId]
    ),
  ]);

  // Optional teammate tables (bookings / vehicles) — safely queried if present
  let vehicles = [];
  let activeBookings = [];
  try {
    const vRes = await pool.query(
      `SELECT * FROM vehicles WHERE user_id = $1 ORDER BY id DESC LIMIT 10`,
      [userId]
    );
    vehicles = vRes.rows;
  } catch (_) {
    vehicles = [];
  }

  try {
    const bRes = await pool.query(
      `SELECT * FROM bookings WHERE user_id = $1 ORDER BY created_at DESC LIMIT 10`,
      [userId]
    );
    activeBookings = bRes.rows;
  } catch (_) {
    // Fallback to completed BOOKING agent conversations if bookings table is not yet migrated
    activeBookings = conversationsRes.rows.filter(
      (c) => c.agent_type === "BOOKING"
    );
  }

  return {
    profile: userRes.rows[0] || null,
    stats: {
      unreadNotifications: unreadNotifRes.rows[0]?.unread_count || 0,
      upcomingReminders: remindersRes.rowCount,
      totalRecentReviews: recentReviewsRes.rowCount,
      activeBookingsCount: activeBookings.length,
      registeredVehiclesCount: vehicles.length,
    },
    vehicles,
    activeBookings,
    upcomingReminders: remindersRes.rows,
    recentReviews: recentReviewsRes.rows,
    recentNotifications: recentNotifsRes.rows,
  };
}

module.exports = { getCustomerDashboardSummary };