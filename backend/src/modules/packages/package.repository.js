const pool = require("../../config/db");

const findAll = async ({limit=100,offset=0}={}) => {
  const result = await pool.query(`
    SELECT p.*,
      COALESCE((SELECT json_agg(json_build_object('service_id',s.service_id,'name',s.name) ORDER BY s.service_id)
        FROM package_services ps JOIN services s ON s.service_id=ps.service_id
        WHERE ps.package_id=p.package_id),'[]') AS services
    FROM (SELECT * FROM service_packages WHERE is_active ORDER BY package_id LIMIT $1 OFFSET $2) p
    ORDER BY p.package_id
  `,[limit,offset]);
  return result.rows;
};

const findById = async (id) => {
  const result = await pool.query(`
    SELECT p.*,
      COALESCE(
        JSON_AGG(JSON_BUILD_OBJECT('service_id', s.service_id, 'name', s.name))
        FILTER (WHERE s.service_id IS NOT NULL), '[]'
      ) AS services
    FROM service_packages p
    LEFT JOIN package_services ps ON p.package_id = ps.package_id
    LEFT JOIN services s ON ps.service_id = s.service_id
    WHERE p.package_id = $1 AND p.is_active
    GROUP BY p.package_id
  `, [id]);
  return result.rows[0] || null;
};

async function checkServices(client, ids) {
  const active = await client.query("SELECT service_id FROM services WHERE is_active AND service_id=ANY($1::int[]) ORDER BY service_id FOR SHARE", [ids]);
  if (active.rowCount !== new Set(ids.map(Number)).size) throw require("../../common/errors").httpError(400, "Select active services only.");
}
const insertPackageWithServices = async (name, description, price, duration, serviceIds) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await checkServices(client,serviceIds);
    const packageResult = await client.query(
      `INSERT INTO service_packages (name, description, price, estimated_duration)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name, description, price, duration]
    );
    const newPackage = packageResult.rows[0];
    for (const serviceId of serviceIds) {
      await client.query(
        "INSERT INTO package_services (package_id, service_id) VALUES ($1, $2)",
        [newPackage.package_id, serviceId]
      );
    }
    await client.query("COMMIT");
    return newPackage;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

module.exports = {
  checkServices,
  findAll,
  findById,
  insertPackageWithServices,
};