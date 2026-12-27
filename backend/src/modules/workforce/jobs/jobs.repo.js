// FILE: src/modules/workforce/jobs/jobs.repo.js
const db = require('../../../config/db');

// 1. Naya Job Card banana
const {transaction}=require('../../../common/database');
const {httpError}=require('../../../common/errors');
const createJobCard = async (data) => transaction(async client=>{
 const {rows}=await client.query('SELECT * FROM service_bookings WHERE booking_id=$1 FOR UPDATE',[data.booking_id]);
 const booking=rows[0];
 if(!booking) throw httpError(404,'Booking not found.');
 if(Number(data.vehicle_id)!==booking.vehicle_id) throw httpError(400,'Vehicle does not match the booking.');
 if(!['pending','confirmed'].includes(booking.status)||booking.job_card_created) throw httpError(409,'This booking cannot receive another job card.');
 const result=await client.query(`INSERT INTO job_cards(booking_id,vehicle_id,complaint_details,priority,deadline,service_mileage) VALUES($1,$2,$3,$4,$5,(SELECT mileage FROM vehicles WHERE vehicle_id=$2)) RETURNING *`,[data.booking_id,data.vehicle_id,data.complaint_details,data.priority||'Normal',data.deadline||booking.end_time]);
 await client.query('UPDATE service_bookings SET job_card_created=TRUE WHERE booking_id=$1',[data.booking_id]);
 return result.rows[0];
});

// 2. Job Card ko Mechanic aur Bay assign karna (Workload & Bay check ke sath)
const assignJobCard = async(jobId,workerId,bayId=null)=>transaction(async client=>{
 await client.query('SELECT pg_advisory_xact_lock(874240)');
 await client.query('SELECT pg_advisory_xact_lock(874241)');
 const job=(await client.query('SELECT * FROM job_cards WHERE id=$1 FOR UPDATE',[jobId])).rows[0];
 if(!job)throw httpError(404,'Job not found.');
 if(!['Pending','Assigned'].includes(job.status))throw httpError(409,'Only pending or assigned jobs can be reassigned.');
 const worker=await client.query(`SELECT w.id,w.user_id FROM workers w JOIN users u ON u.id=w.user_id JOIN roles r ON r.id=u.role_id WHERE w.id=$1 AND w.status='Active' AND u.status='active' AND r.name='mechanic' FOR SHARE OF w,u`,[workerId]);
 if(!worker.rowCount)throw httpError(400,'Select an active mechanic.');
 if(bayId){const bay=await client.query('SELECT bay_id FROM workshop_bays WHERE bay_id=$1 AND is_active',[bayId]);if(!bay.rowCount)throw httpError(400,'Select an active bay.');}
 const slot=(await client.query('SELECT * FROM service_bookings WHERE booking_id=$1 FOR UPDATE',[job.booking_id])).rows[0];
 const target=bayId||job.bay_id||slot.bay_id;
 if(target!==slot.bay_id){
   const reserved=await client.query("SELECT 1 FROM service_bookings WHERE bay_id=$1 AND booking_id<>$2 AND status IN ('pending','confirmed') AND start_time<$3 AND end_time>$4",[target,slot.booking_id,slot.end_time,slot.start_time]);
   if(reserved.rowCount)throw httpError(409,'Bay already reserved.');
   await client.query('UPDATE service_bookings SET bay_id=$1 WHERE booking_id=$2',[target,slot.booking_id]);
 }
 const overlap=await client.query(`SELECT j.id FROM job_cards j JOIN service_bookings b ON b.booking_id=j.booking_id
 JOIN service_bookings target ON target.booking_id=$2
 WHERE j.id<>$1 AND j.status NOT IN ('Completed','Cancelled')
 AND (j.assigned_worker_id=$3 OR ($4::int IS NOT NULL AND j.bay_id=$4))
 AND b.start_time<target.end_time AND b.end_time>target.start_time`,[jobId,job.booking_id,workerId,target]);
 if(overlap.rowCount)throw httpError(409,'Mechanic or bay already assigned for this time.');
 if(job.assigned_worker_id!==Number(workerId)||job.bay_id!==target)
  await client.query("INSERT INTO notifications(user_id,type,title,message) VALUES($1,'JOB_ASSIGNED','Workshop assignment',$2)",[worker.rows[0].user_id,'You have been assigned job '+jobId]);
 return (await client.query("UPDATE job_cards SET assigned_worker_id=$1,bay_id=COALESCE($2,bay_id),status='Assigned' WHERE id=$3 RETURNING *",[workerId,target,jobId])).rows[0];
});

// 3. Mechanic ke assigned jobs (Priority aur Deadline ke mutabiq sorted)
const getMechanicJobs = async (workerId,{limit=100,offset=0}={}) => {
    const query = `
        SELECT j.*,v.make,v.model,v.year,v.plate_no,v.mileage FROM job_cards j JOIN vehicles v ON v.vehicle_id=j.vehicle_id
        WHERE assigned_worker_id = $1
        ORDER BY 
            CASE priority
                WHEN 'Urgent' THEN 1
                WHEN 'High' THEN 2
                WHEN 'Normal' THEN 3
                WHEN 'Low' THEN 4
                ELSE 5
            END ASC,
            deadline ASC NULLS LAST,
            j.created_at DESC,j.id DESC LIMIT $2 OFFSET $3;
    `;
    const result = await db.query(query, [workerId,limit,offset]);
    return result.rows;
};

// 4. Single Job Card details + Inspection + Photos + Status Log (Live Progress ke liye bhi)
const getJobDetails = async (jobId) => {
    const jobRes = await db.query('SELECT * FROM job_cards WHERE id = $1', [jobId]);
    if (jobRes.rows.length === 0) return null;

    const [inspectionsRes, photosRes, logsRes] = await Promise.all([
        db.query('SELECT * FROM job_inspections WHERE job_card_id = $1 ORDER BY inspected_at DESC', [jobId]),
        db.query('SELECT * FROM job_photos WHERE job_card_id = $1 ORDER BY uploaded_at DESC', [jobId]),
        db.query('SELECT * FROM job_status_log WHERE job_card_id = $1 ORDER BY created_at ASC', [jobId])
    ]);

    return {
        ...jobRes.rows[0], progress_stage:require('./progress')(jobRes.rows[0].status),
        inspections: inspectionsRes.rows,
        photos: photosRes.rows,
        status_history: logsRes.rows.map(row=>({...row,progress_stage:require('./progress')(row.new_status)}))
    };
};

// 5. Job Card fields update karna
const updateJobDetails = async (jobId, updateData) => {
    const { complaint_details, priority, deadline, bay_id } = updateData;
    const query = `
        UPDATE job_cards
        SET
            complaint_details = COALESCE($1, complaint_details),
            priority = COALESCE($2, priority),
            deadline = COALESCE($3, deadline),
            bay_id = COALESCE($4, bay_id)
        WHERE id = $5
        RETURNING *;
    `;
    const result = await db.query(query, [complaint_details, priority, deadline, bay_id, jobId]);
    return result.rows[0];
};

// 6. Inspection save karna
const saveInspection = async (jobId, inspectionData) => {
    const { checklist_data, faults_found, mechanic_notes } = inspectionData;
    const query = `
        INSERT INTO job_inspections (job_card_id, checklist_data, faults_found, mechanic_notes)
        VALUES ($1, $2, $3, $4) RETURNING *;
    `;
    const result = await db.query(query, [
        jobId,
        JSON.stringify(checklist_data),
        faults_found || null,
        mechanic_notes || null
    ]);
    return result.rows[0];
};

// 7. Status update karne aur Log save karne ka function (Timestamps ke sath)
const updateJobStatus = async (jobId, newStatus, changedBy) => {
    const currentJob = await db.query('SELECT * FROM job_cards WHERE id = $1', [jobId]);
    if (currentJob.rows.length === 0) throw require('../../../common/errors').httpError(400,"Job not found");
    const job = currentJob.rows[0];
    const oldStatus = job.status;

    const setStarted = ['Inspection', 'In-Repair'].includes(newStatus) && !job.started_at;
    const setCompleted = newStatus === 'Completed';

    const updateQuery = `
        UPDATE job_cards
        SET 
            status = $1,
            started_at = CASE WHEN $2 THEN CURRENT_TIMESTAMP ELSE started_at END,
            completed_at = CASE WHEN $3 THEN CURRENT_TIMESTAMP ELSE completed_at END
        WHERE id = $4
        RETURNING *;
    `;
    const updatedJob = await db.query(updateQuery, [newStatus, setStarted, setCompleted, jobId]);

    const logQuery = `
        INSERT INTO job_status_log (job_card_id, old_status, new_status, changed_by)
        VALUES ($1, $2, $3, $4) RETURNING *;
    `;
    await db.query(logQuery, [jobId, oldStatus, newStatus, changedBy]);

    return updatedJob.rows[0];
};

// 8. Job Photo save karna (caption ke sath)
const saveJobPhoto = async (jobId, photoUrl, uploadedBy, caption = null) => {
    const query = `
        INSERT INTO job_photos (job_card_id, photo_url, caption, uploaded_by)
        VALUES ($1, $2, $3, $4) RETURNING *;
    `;
    const result = await db.query(query, [jobId, photoUrl, caption, uploadedBy]);
    return result.rows[0];
};

// 9. Vehicle ki maintenance history nikalna
const getVehicleHistory = async (vehicleId,{limit=100,offset=0}={}) => {
    const query = `
        SELECT 
            jc.id AS job_card_id,jc.service_mileage AS mileage,COALESCE(ip.parts,'[]') AS parts,b.start_time AS service_date,sp.name AS package_name,
            jc.complaint_details,
            jc.status,
            jc.created_at,
            jc.completed_at,
            ji.faults_found,
            ji.mechanic_notes,
            i.labour_cost,
            i.parts_cost,
            i.pickup_fee,
            i.total_amount,
            i.status AS invoice_status
        FROM job_cards jc
        JOIN service_bookings b ON b.booking_id=jc.booking_id JOIN service_packages sp ON sp.package_id=b.package_id
        LEFT JOIN issued_job_parts ip ON ip.job_card_id=jc.id
        LEFT JOIN LATERAL (SELECT * FROM job_inspections WHERE job_card_id=jc.id ORDER BY inspected_at DESC,id DESC LIMIT 1) ji ON true
        LEFT JOIN invoices i ON jc.id = i.job_card_id
        WHERE jc.vehicle_id = $1 AND jc.status = 'Completed'
        ORDER BY jc.completed_at DESC NULLS LAST, jc.created_at DESC,jc.id DESC LIMIT $2 OFFSET $3;
    `;
    const result = await db.query(query, [vehicleId,limit,offset]);
    return result.rows;
};

// 10. Mechanic Dashboard ka complete data lana
const getMechanicDashboard = async (workerId, userId) => {
    const jobsQuery = `
        SELECT j.*, (b.start_time AT TIME ZONE 'Asia/Karachi')::date=(now() AT TIME ZONE 'Asia/Karachi')::date AS today
        FROM job_cards j JOIN service_bookings b ON j.booking_id=b.booking_id
        WHERE assigned_worker_id = $1 AND j.status NOT IN ('Completed', 'Cancelled')
        ORDER BY deadline ASC NULLS LAST, j.created_at DESC;
    `;
    const jobsResult = await db.query(jobsQuery, [workerId]);

    const attendanceQuery = `
        SELECT * FROM worker_attendance
        WHERE worker_id = $1 AND date = (now() AT TIME ZONE 'Asia/Karachi')::date
        ORDER BY check_in_time DESC LIMIT 1;
    `;
    const attendanceResult = await db.query(attendanceQuery, [workerId]);

    const pendingRequisitions=(await db.query("SELECT * FROM parts_requisitions WHERE requested_by=$1 AND status='Pending' ORDER BY created_at DESC",[userId])).rows;
    const notifications=(await db.query("SELECT * FROM notifications WHERE user_id=$1 AND NOT is_read ORDER BY created_at DESC LIMIT 10",[userId])).rows;

    return {
        activeJobs: jobsResult.rows.filter(j=>j.today),
        otherActiveJobs: jobsResult.rows.filter(j=>!j.today),
        todayAttendance: attendanceResult.rows[0] || null,
        pendingRequisitions,
        notifications
    };
};

// 11. Job ID se Job nikalna
const getJobById = async (jobId) => {
    const result = await db.query('SELECT * FROM job_cards WHERE id = $1', [jobId]);
    return result.rows[0];
};

// Helper: user_id se worker nikalna
const getWorkerByUserId = async (userId) => {
    const result = await db.query('SELECT * FROM workers WHERE user_id = $1', [userId]);
    return result.rows[0];
};

async function availability(jobId){
 const slot=(await db.query('SELECT b.* FROM job_cards j JOIN service_bookings b USING(booking_id) WHERE j.id=$1',[jobId])).rows[0];
 if(!slot)throw httpError(404,'Job not found.');
 const params=[jobId,slot.start_time,slot.end_time];
 const mechanics=await db.query(`SELECT w.id,u.full_name,count(j.id)::int AS workload,
   count(j.id) FILTER(WHERE b.start_time<$3 AND b.end_time>$2)=0 AS available
   FROM workers w JOIN users u ON u.id=w.user_id JOIN roles r ON r.id=u.role_id
   LEFT JOIN job_cards j ON j.assigned_worker_id=w.id AND j.id<>$1 AND j.status NOT IN ('Completed','Cancelled')
   LEFT JOIN service_bookings b ON b.booking_id=j.booking_id
   WHERE w.status='Active' AND u.status='active' AND r.name='mechanic'
   GROUP BY w.id,u.full_name ORDER BY workload,w.id`,params);
 const bays=await db.query(`SELECT bay_id,bay_name,NOT EXISTS(
   SELECT 1 FROM service_bookings b LEFT JOIN job_cards j USING(booking_id)
   WHERE coalesce(j.bay_id,b.bay_id)=w.bay_id AND b.booking_id<>$1 AND b.status IN ('pending','confirmed')
   AND b.start_time<$3 AND b.end_time>$2) AS available FROM workshop_bays w WHERE is_active`,[slot.booking_id,...params.slice(1)]);
 return {mechanics:mechanics.rows,bays:bays.rows};
}
module.exports = {availability,
    createJobCard,
    assignJobCard,
    getMechanicJobs,
    getJobDetails,
    updateJobDetails,
    saveInspection,
    updateJobStatus,
    saveJobPhoto,
    getVehicleHistory,
    getMechanicDashboard,
    getJobById,
    getWorkerByUserId
};