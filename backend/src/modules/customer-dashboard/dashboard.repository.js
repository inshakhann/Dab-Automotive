const pool=require('../../config/db');
async function getCustomerDashboardSummary(userId){
 const [profile,notifications,reviews,reminders,vehicles,bookings,counts,jobs,orders]=await Promise.all([
  pool.query(`SELECT u.id,u.full_name,u.email,r.name AS role,u.created_at FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1`,[userId]),
  pool.query('SELECT * FROM notifications WHERE user_id=$1 ORDER BY created_at DESC LIMIT 5',[userId]),
  pool.query('SELECT r.*,s.sentiment_label FROM reviews r LEFT JOIN review_sentiment s ON s.review_id=r.id WHERE r.user_id=$1 AND NOT r.is_hidden ORDER BY r.created_at DESC LIMIT 5',[userId]),
  pool.query("SELECT * FROM service_reminders WHERE user_id=$1 AND status='PENDING' ORDER BY due_date LIMIT 5",[userId]),
  pool.query('SELECT v.* FROM vehicles v JOIN customers c ON c.customer_id=v.customer_id WHERE c.user_id=$1 AND NOT v.is_deleted ORDER BY v.vehicle_id DESC',[userId]),
  pool.query("SELECT b.* FROM service_bookings b JOIN customers c ON c.customer_id=b.customer_id WHERE c.user_id=$1 AND b.status IN ('pending','confirmed') ORDER BY b.start_time",[userId]),
  pool.query(`SELECT (SELECT count(*)::int FROM notifications WHERE user_id=$1 AND NOT is_read) AS unread,(SELECT count(*)::int FROM service_reminders WHERE user_id=$1 AND status='PENDING') AS reminders`,[userId]),
  pool.query("SELECT j.id,j.booking_id,j.status FROM job_cards j JOIN service_bookings b ON b.booking_id=j.booking_id JOIN customers c ON c.customer_id=b.customer_id WHERE c.user_id=$1 AND j.status NOT IN ('Completed','Cancelled') ORDER BY j.id DESC",[userId]),
  pool.query("SELECT o.* FROM orders o JOIN customers c ON c.customer_id=o.customer_id WHERE c.user_id=$1 ORDER BY o.id DESC LIMIT 10",[userId])
 ]);
 return {orders:orders.rows,repairs:jobs.rows.map(j=>({...j,progress_stage:require('../workforce/jobs/progress')(j.status)})),profile:profile.rows[0],stats:{unreadNotifications:counts.rows[0].unread,upcomingReminders:counts.rows[0].reminders,totalRecentReviews:reviews.rowCount,activeBookingsCount:bookings.rowCount,registeredVehiclesCount:vehicles.rowCount},vehicles:vehicles.rows,activeBookings:bookings.rows,upcomingReminders:reminders.rows,recentReviews:reviews.rows,recentNotifications:notifications.rows};
}
module.exports={getCustomerDashboardSummary};
