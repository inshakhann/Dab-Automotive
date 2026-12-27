// FILE: src/modules/workforce/workers/workers.repo.js
const db = require('../../../config/db');
const { transaction } = require('../../../common/database');

// 1. Naya Worker create karna
const createWorker = async (workerData) => {
    const { user_id, designation, skills, shift_start = '09:00:00', shift_end = '18:00:00' } = workerData;
    const check=await db.query("SELECT u.id FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1 AND r.name='mechanic' AND u.status='active'",[user_id]);
    if(!check.rowCount) throw require('../../../common/errors').httpError(400,'Worker must be an active mechanic account.');
    const query = `
        INSERT INTO workers (user_id, designation, skills, shift_start, shift_end)
        VALUES ($1, $2, $3, $4, $5) RETURNING *;
    `;
    const result = await db.query(query, [user_id, designation, skills || null, shift_start, shift_end]);
    return result.rows[0];
};

// 2. Saare workers lena (User profile + performance summary ke sath)
const getAllWorkers = async ({limit=100,offset=0}={}) => {
    const query = `
        SELECT 
            w.*,
            u.full_name,
            u.email,
            u.phone,
            COUNT(DISTINCT jc.id) FILTER (WHERE jc.status = 'Completed') AS completed_jobs,
            COUNT(DISTINCT jc.id) FILTER (WHERE jc.status NOT IN ('Completed', 'Cancelled')) AS active_jobs
        FROM workers w
        JOIN users u ON w.user_id = u.id
        LEFT JOIN job_cards jc ON jc.assigned_worker_id = w.id
        GROUP BY w.id, u.full_name, u.email, u.phone
        ORDER BY w.created_at DESC,w.id DESC LIMIT $1 OFFSET $2;
    `;
    const result = await db.query(query,[limit,offset]);
    return result.rows;
};

// 3. Worker Update karna
const updateWorker = async (workerId, updateData) => {
    const { designation, skills, shift_start, shift_end, status } = updateData;
    return transaction(async (client) => {
        const current = (await client.query(
            'SELECT user_id,status FROM workers WHERE id=$1 FOR UPDATE',
            [workerId],
        )).rows[0];
        if (!current) return null;

        const result = await client.query(`
            UPDATE workers
            SET
                designation = COALESCE($1, designation),
                skills = COALESCE($2, skills),
                shift_start = COALESCE($3, shift_start),
                shift_end = COALESCE($4, shift_end),
                status = COALESCE($5, status)
            WHERE id = $6
            RETURNING *;
        `, [designation, skills, shift_start, shift_end, status, workerId]);

        if (current.status !== result.rows[0].status) {
            await client.query(
                'UPDATE users SET token_version=token_version+1,updated_at=CURRENT_TIMESTAMP WHERE id=$1',
                [current.user_id],
            );
        }
        return result.rows[0];
    });
};

// 4. Worker Soft Delete (Deactivate - history mehfooz rehti hai)
const deactivateWorker = async (workerId) => {
    return updateWorker(workerId, { status: 'Inactive' });
};

// Helper: Logged-in user_id se worker record nikalna
const getWorkerByUserId = async (userId) => {
    const result = await db.query('SELECT * FROM workers WHERE user_id = $1', [userId]);
    return result.rows[0];
};

// 5. Worker Check-in karna (Late flag calculation ke sath)
const checkInWorker = async (workerId) => {
    const workerRes = await db.query('SELECT * FROM workers WHERE id = $1 AND status = $2', [workerId, 'Active']);
    if (workerRes.rows.length === 0) {
        throw require('../../../common/errors').httpError(400,"Active worker profile not found.");
    }
    const worker = workerRes.rows[0];

    const checkQuery = `SELECT * FROM worker_attendance WHERE worker_id = $1 AND check_out_time IS NULL`;
    const checkResult = await db.query(checkQuery, [workerId]);
    if (checkResult.rows.length > 0) {
        throw require('../../../common/errors').httpError(400,"Worker is already checked in!");
    }

    const shiftStart = worker.shift_start || '09:00:00';
    const query = `
        INSERT INTO worker_attendance (worker_id, date, check_in_time, is_late)
        VALUES ($1, (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Karachi')::date, CURRENT_TIMESTAMP, ((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Karachi')::time > $2::time))
        RETURNING *;
    `;
    const result = await db.query(query, [workerId, shiftStart]);
    return result.rows[0];
};

// 6. Worker Check-out karna (Hours worked calculation ke sath)
const checkOutWorker = async (workerId) => {
    const query = `
        UPDATE worker_attendance
        SET 
            check_out_time = CURRENT_TIMESTAMP,
            hours_worked = ROUND(EXTRACT(EPOCH FROM (CURRENT_TIMESTAMP - check_in_time)) / 3600.0, 2)
        WHERE worker_id = $1 AND check_out_time IS NULL
        RETURNING *;
    `;
    const result = await db.query(query, [workerId]);

    if (result.rows.length === 0) {
        throw require('../../../common/errors').httpError(400,"No active check-in found for this worker.");
    }
    return result.rows[0];
};

module.exports = {
    createWorker,
    getAllWorkers,
    updateWorker,
    deactivateWorker,
    getWorkerByUserId,
    checkInWorker,
    checkOutWorker
};