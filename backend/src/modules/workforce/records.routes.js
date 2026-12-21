const router = require("express").Router();
const db = require("../../config/db");
const roles = require("../../middleware/allow-roles");
const pagination = require("../../middleware/pagination");
const authenticate = require("../../middleware/authenticate");

// Resolve ownership before paging. Mechanics already have /jobs/assigned.
for (const invoices of [false, true]) {
  router.get(
    invoices ? "/invoices" : "/jobs",
    authenticate,
    roles("customer", "owner", "administrator"),
    pagination,
    async (req, res, next) => {
      try {
        const { limit, offset } = req.pagination;
        const result = await db.query(
          `
    SELECT ${invoices ? "i.*" : "j.*"},b.booking_reference,b.start_time,v.plate_no,v.make,v.model,p.name AS package_name
    FROM job_cards j
    ${invoices ? "JOIN invoices i ON i.job_card_id=j.id" : ""}
    JOIN service_bookings b ON b.booking_id=j.booking_id
    JOIN service_packages p ON p.package_id=b.package_id
    JOIN vehicles v ON v.vehicle_id=j.vehicle_id
    JOIN customers c ON c.customer_id=b.customer_id
    WHERE ($1::boolean OR c.user_id=$2)
    ORDER BY ${invoices ? "i.id" : "j.id"} DESC LIMIT $3 OFFSET $4`,
          [req.user.role !== "customer", req.user.id, limit, offset],
        );
        res.json({ success: true, data: result.rows });
      } catch (error) {
        next(error);
      }
    },
  );
}
module.exports = router;
