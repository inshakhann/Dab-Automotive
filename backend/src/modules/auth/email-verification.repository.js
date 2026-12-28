const pool = require("../../config/db");

let columnReady = false;

// Production migrations are run by hand, so the code can be live before
// migration 027. Until the column exists, sign-up works without verification.
async function hasColumn(client = pool) {
  if (columnReady) return true;

  const result = await client.query(
    `SELECT 1
     FROM pg_attribute
     WHERE attrelid = 'users'::regclass
       AND attname = 'email_verified'
       AND NOT attisdropped`,
  );

  columnReady = result.rowCount > 0;
  return columnReady;
}

async function needsVerification(client, userId) {
  if (!(await hasColumn(client))) return false;

  const result = await client.query(
    "SELECT email_verified FROM users WHERE id = $1",
    [userId],
  );

  return result.rows[0]?.email_verified === false;
}

async function markVerified(client, userId) {
  if (!(await hasColumn(client))) return;

  await client.query(
    `UPDATE users
     SET email_verified = true,
         updated_at = clock_timestamp()
     WHERE id = $1
       AND NOT email_verified`,
    [userId],
  );
}

module.exports = { hasColumn, needsVerification, markVerified };
