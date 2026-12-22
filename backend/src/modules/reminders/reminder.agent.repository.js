const pool = require("../../config/db");

const findByCustomer = async (customerId) => {
  const result = await pool.query(
    `SELECT r.reminder_id AS id, r.reminder_type, r.scheduled_at,
            r.status, r.retry_count, b.booking_reference,
            p.name AS package_name, v.make, v.model, v.plate_no
     FROM reminders r
     JOIN service_bookings b ON b.booking_id = r.booking_id
     JOIN service_packages p ON p.package_id = b.package_id
     JOIN vehicles v ON v.vehicle_id = b.vehicle_id
     WHERE b.customer_id = $1
     ORDER BY r.scheduled_at`,
    [customerId]
  );
  return result.rows;
};

const cancelByCustomer = async (reminderId, customerId) => {
  const result = await pool.query(
    `UPDATE reminders r
     SET status = 'cancelled'
     FROM service_bookings b
     WHERE r.booking_id = b.booking_id
       AND r.reminder_id = $1
       AND b.customer_id = $2
       AND r.status = 'pending'
     RETURNING r.reminder_id`,
    [reminderId, customerId]
  );
  return result.rows[0] || null;
};

module.exports = { findByCustomer, cancelByCustomer };
