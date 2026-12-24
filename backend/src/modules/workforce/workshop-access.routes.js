const router = require("express").Router();
const db = require("../../config/db");
const roles = require("../../middleware/allow-roles");
const pagination = require("../../middleware/pagination");
const authenticate = require("../../middleware/authenticate");
const { transaction, audit } = require("../../common/database");
const { httpError } = require("../../common/errors");

function endpoint(action) {
  return async (req, res, next) => {
    try {
      res.json({ success: true, data: await action(req) });
    } catch (error) {
      next(error);
    }
  };
}
function positive(id) {
  if (!/^[1-9]\d*$/.test(id) || Number(id) > 2147483647)
    throw httpError(400, "Invalid identifier.");
  return Number(id);
}

router.get(
  "/workshop/details",
  endpoint(async () => require("../../config/workshop").publicDetails()),
);
// No customer information or individual reservation times in the public summary.
router.get(
  "/workshop/capacity",
  endpoint(
    async () =>
      (
        await db.query(`
 SELECT count(*)::int AS total,count(*) FILTER(WHERE EXISTS(
  SELECT 1 FROM service_bookings b WHERE b.bay_id=w.bay_id
    AND b.status IN ('pending','confirmed') AND b.start_time<=now() AND b.end_time>now()
 ))::int AS reserved,now() AS checked_at
 FROM workshop_bays w WHERE w.is_active`)
      ).rows[0],
  ),
);

router.get(
  "/workshop/attendance",
  authenticate,
  roles("mechanic", "administrator", "owner"),
  pagination,
  endpoint(async (req) => {
    const self = req.user.role === "mechanic";
    if (self && req.query.worker_id !== undefined)
      throw httpError(403, "Use your own attendance history.");
    const worker = self ? null : positive(req.query.worker_id);
    return (
      await db.query(
        `SELECT a.id,a.date::text AS shift_date,
 to_char(a.check_in_time,'HH24:MI') AS arrival,to_char(a.check_out_time,'HH24:MI') AS departure,
 a.is_late FROM worker_attendance a JOIN workers w ON w.id=a.worker_id
 WHERE (($1::integer IS NOT NULL AND w.user_id=$1) OR w.id=$2)
 ORDER BY a.check_in_time DESC,a.id DESC LIMIT $3 OFFSET $4`,
        [
          self ? req.user.id : null,
          worker,
          req.pagination.limit,
          req.pagination.offset,
        ],
      )
    ).rows;
  }),
);

// Closed cards form a read-only archive, without destroying invoice or vehicle history.
router.get(
  "/workshop/archive",
  authenticate,
  roles("mechanic", "administrator", "owner", "customer"),
  pagination,
  endpoint(async (req) => {
    const manager = ["owner", "administrator"].includes(req.user.role);
    if (!manager && req.query.worker_id !== undefined)
      throw httpError(403, "Worker filter is for management only.");
    const worker =
      req.query.worker_id === undefined ? null : positive(req.query.worker_id);
    return (
      await db.query(
        `SELECT j.id,j.status,j.completed_at,j.deadline,j.complaint_details,
 v.plate_no,b.booking_reference,p.name AS package_name,u.full_name AS mechanic
 FROM job_cards j JOIN service_bookings b ON b.booking_id=j.booking_id
 JOIN vehicles v ON v.vehicle_id=j.vehicle_id JOIN customers c ON c.customer_id=v.customer_id
 JOIN service_packages p ON p.package_id=b.package_id
 LEFT JOIN workers w ON w.id=j.assigned_worker_id LEFT JOIN users u ON u.id=w.user_id
 WHERE j.status IN ('Completed','Cancelled') AND ($1::boolean OR
 ($2='mechanic' AND w.user_id=$3) OR ($2='customer' AND c.user_id=$3))
 AND ($4::int IS NULL OR w.id=$4)
 ORDER BY j.completed_at DESC NULLS LAST,j.id DESC LIMIT $5 OFFSET $6`,
        [
          manager,
          req.user.role,
          req.user.id,
          worker,
          req.pagination.limit,
          req.pagination.offset,
        ],
      )
    ).rows;
  }),
);

router.put(
  "/inventory/requisitions/:id/cancel",
  authenticate,
  roles("mechanic"),
  endpoint((req) =>
    transaction(async (client) => {
      const id = positive(req.params.id);
      // The manager decision takes this same row lock before issuing parts.
      const {
        rows: [request],
      } = await client.query(
        "SELECT status FROM parts_requisitions WHERE id=$1 AND requested_by=$2 FOR UPDATE",
        [id, req.user.id],
      );
      if (!request) throw httpError(404, "Parts request not found.");
      if (request.status !== "Pending")
        throw httpError(409, "Only a pending request can be cancelled.");
      const result = await client.query(
        "UPDATE parts_requisitions SET status='Cancelled',updated_at=now() WHERE id=$1 RETURNING id,status",
        [id],
      );
      await audit(
        client,
        req.user.id,
        "inventory.requisition.cancel",
        "requisition",
        id,
        { status: "Cancelled" },
      );
      return result.rows[0];
    }),
  ),
);

// Only unused catalogue entries can be removed. Never cascade to package contents.
router.delete(
  "/services/:id",
  authenticate,
  roles("owner"),
  endpoint((req) =>
    transaction(async (client) => {
      const id = positive(req.params.id);
      const locked = await client.query(
        "SELECT service_id FROM services WHERE service_id=$1 AND is_active FOR UPDATE",
        [id],
      );
      if (!locked.rowCount) throw httpError(404, "Service not found.");
      if (
        (
          await client.query(
            "SELECT 1 FROM package_services WHERE service_id=$1 LIMIT 1",
            [id],
          )
        ).rowCount
      )
        throw httpError(
          409,
          "Service belongs to a current or historical package. Its record must be kept.",
        );
      await client.query(
        "UPDATE services SET is_active=false,updated_at=now() WHERE service_id=$1",
        [id],
      );
      await audit(client, req.user.id, "service.remove", "service", id, {});
      return { service_id: id };
    }),
  ),
);
const corrections = "/workshop/jobs/:id/corrections";
async function completedJob(client, req) {
  const id = positive(req.params.id);
  const row = await client.query(`SELECT j.id FROM job_cards j
    JOIN vehicles v ON v.vehicle_id=j.vehicle_id JOIN customers c ON c.customer_id=v.customer_id
    LEFT JOIN workers w ON w.id=j.assigned_worker_id
    WHERE j.id=$1 AND j.status='Completed' AND
    ($2 IN ('owner','administrator') OR ($2='customer' AND c.user_id=$3)
     OR ($2='mechanic' AND w.user_id=$3)) FOR SHARE OF j`,
    [id,req.user.role,req.user.id]);
  if (!row.rowCount) throw httpError(404, "Completed job not found.");
  return id;
}
router.get(corrections, authenticate, roles("owner","administrator","mechanic","customer"), pagination,
  endpoint(req => transaction(async client => {
    const id = await completedJob(client, req);
    return (await client.query(`SELECT m.id,m.correction,m.author_role,m.recorded_at,u.full_name AS author
      FROM maintenance_corrections m JOIN users u ON u.id=m.actor_id
      WHERE m.job_id=$1 ORDER BY m.id DESC LIMIT $2 OFFSET $3`,
      [id,req.pagination.limit,req.pagination.offset])).rows;
  })));
router.post(corrections, authenticate, roles("owner","mechanic"),
  endpoint(req => transaction(async client => {
    const id = await completedJob(client, req);
    const note = req.body?.correction;
    if (typeof note !== "string" || !note.trim() || note.trim().length > 1200)
      throw httpError(400, "Enter a correction of up to 1200 characters.");
    const saved = await client.query(`INSERT INTO maintenance_corrections(job_id,actor_id,author_role,correction)
      VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING id`,
      [id,req.user.id,req.user.role,note.trim()]);
    if (!saved.rowCount) throw httpError(409, "This correction is already recorded.");
    await audit(client,req.user.id,"maintenance.correct","job_card",id,{correction_id:saved.rows[0].id});
    return saved.rows[0];
  })));
module.exports = router;
