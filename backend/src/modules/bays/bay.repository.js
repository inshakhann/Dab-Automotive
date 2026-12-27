const pool = require("../../config/db");

const findAll = async ({limit=100,offset=0}={}) => {
  const result = await pool.query("SELECT * FROM workshop_bays ORDER BY bay_id LIMIT $1 OFFSET $2",[limit,offset]);
  return result.rows;
};

const insertBay = async (name, description) => {
  const result = await pool.query(
    `INSERT INTO workshop_bays (bay_name, description)
     VALUES ($1, $2)
     RETURNING *`,
    [name, description]
  );
  return result.rows[0];
};

module.exports = {
  findAll,
  insertBay,
};