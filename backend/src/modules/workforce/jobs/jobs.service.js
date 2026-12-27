// FILE: src/modules/workforce/jobs/jobs.service.js
const jobsRepo = require('./jobs.repo');
const invoicesService = require('../invoices/invoices.service');
const db = require('../../../config/db');

const createJob = async (jobData) => {
    return await jobsRepo.createJobCard(jobData);
};

const assignJob = async (jobId, workerId, bayId) => {
    const updated = await jobsRepo.assignJobCard(jobId, workerId, bayId);
    if (!updated) throw require('../../../common/errors').httpError(400,"Job not found");
    return updated;
};

const getAssignedJobs = async (user, paramWorkerId,page) => {
    let workerId = paramWorkerId ? Number(paramWorkerId) : null;
    if (user.role === 'mechanic') {
        const worker = await jobsRepo.getWorkerByUserId(user.id);
        if (!worker) throw require('../../../common/errors').httpError(400,"Worker profile not found.");
        if(paramWorkerId && Number(paramWorkerId)!==worker.id)
            throw require('../../../common/errors').httpError(403,'Access limited to your own worker record.');
        workerId = worker.id;
    }
    return await jobsRepo.getMechanicJobs(workerId,page);
};

const getSingleJob = async (jobId) => {
    const job = await jobsRepo.getJobDetails(jobId);
    if (!job) throw require('../../../common/errors').httpError(400,"Job not found");
    return job;
};

const editJob = async (jobId, updateData) => {
    const updated = await jobsRepo.updateJobDetails(jobId, updateData);
    if (!updated) throw require('../../../common/errors').httpError(400,"Job not found");
    return updated;
};

const saveJobInspection = async (jobId, inspectionData) => {
    return await jobsRepo.saveInspection(jobId, inspectionData);
};

// State Machine + Auto-Invoice on Completion
const {transaction}=require('../../../common/database');
const {httpError}=require('../../../common/errors');
const transitions={Pending:['Assigned','Inspection','Cancelled'],Assigned:['Inspection','Cancelled'],Inspection:['AwaitingParts','In-Repair','Cancelled'],AwaitingParts:['In-Repair','Cancelled'],'In-Repair':['Quality-Check','Cancelled'],'Quality-Check':['Completed','In-Repair','Cancelled'],Completed:[],Cancelled:[]};
const changeJobStatus=async(jobId,newStatus,changedBy,billingInfo={})=>transaction(async client=>{
 const job=(await client.query('SELECT * FROM job_cards WHERE id=$1 FOR UPDATE',[jobId])).rows[0];
 if(!job)throw httpError(404,'Job not found.');
 if(!(transitions[job.status]||[]).includes(newStatus))throw httpError(409,`Invalid status transition from ${job.status} to ${newStatus}.`);
 if(newStatus==='Assigned'&&!job.assigned_worker_id)throw httpError(400,'Assign a mechanic using the assignment endpoint.');
 const updated=(await client.query(`UPDATE job_cards SET status=$1::job_status,started_at=CASE WHEN $1::job_status IN ('Inspection','In-Repair') THEN COALESCE(started_at,CURRENT_TIMESTAMP) ELSE started_at END,completed_at=CASE WHEN $1::job_status='Completed' THEN CURRENT_TIMESTAMP ELSE completed_at END WHERE id=$2 RETURNING *`,[newStatus,jobId])).rows[0];
 await client.query('INSERT INTO job_status_log(job_card_id,old_status,new_status,changed_by) VALUES($1,$2,$3,$4)',[jobId,job.status,newStatus,changedBy]);
 let invoice=null;
 if(newStatus==='Completed'){
  const prices=(await client.query(`SELECT sp.price,COALESCE(pr.pickup_fee,0) AS pickup_fee FROM service_bookings sb JOIN service_packages sp ON sp.package_id=sb.package_id LEFT JOIN pickup_requests pr ON pr.booking_id=sb.booking_id AND pr.status!='cancelled' WHERE sb.booking_id=$1`,[job.booking_id])).rows[0];
  let parts='0.00';
  if((await client.query("SELECT to_regclass('requisition_items') AS t")).rows[0].t){
   parts=(await client.query(`SELECT COALESCE(SUM(ri.quantity_issued*ri.unit_price),0)::text AS amount FROM requisition_items ri JOIN parts_requisitions r ON r.id=ri.requisition_id JOIN parts p ON p.id=ri.part_id WHERE r.job_card_id=$1 AND r.status='Issued'`,[jobId])).rows[0].amount;
  }
  const actor=(await client.query('SELECT r.name FROM users u JOIN roles r ON r.id=u.role_id WHERE u.id=$1',[changedBy])).rows[0];
  if(actor.name==='mechanic'&&Object.values(billingInfo).some(v=>v!==undefined))throw httpError(403,'Mechanics cannot override invoice prices.');
  const values=[billingInfo.labour_cost??prices.price,billingInfo.parts_cost??parts,billingInfo.pickup_fee??prices.pickup_fee];
  if(values.some(v=>!/^\d{1,8}(\.\d{1,2})?$/.test(String(v))))throw httpError(400,'Costs must be non-negative amounts with at most two decimals.');
  invoice=(await client.query(`INSERT INTO invoices(job_card_id,labour_cost,parts_cost,pickup_fee,total_amount,status) VALUES($1,$2,$3,$4,$2::numeric+$3::numeric+$4::numeric,CASE WHEN $2::numeric+$3::numeric+$4::numeric=0 THEN 'Paid'::invoice_status ELSE 'Unpaid'::invoice_status END) ON CONFLICT(job_card_id) DO NOTHING RETURNING *`,[jobId,...values])).rows[0] || (await client.query('SELECT * FROM invoices WHERE job_card_id=$1',[jobId])).rows[0];
  await client.query("UPDATE service_bookings SET status='completed' WHERE booking_id=$1",[job.booking_id]);
 }
 if(newStatus==='Cancelled')await client.query("UPDATE service_bookings SET status='cancelled' WHERE booking_id=$1",[job.booking_id]);
 if(['Completed','Cancelled'].includes(newStatus))await client.query("UPDATE reminders SET status='cancelled' WHERE booking_id=$1 AND status IN ('pending','failed')",[job.booking_id]);
 return {job:updated,invoice};
});

const savePhoto = async (jobId, photoUrl, uploadedBy, caption) => {
    return await jobsRepo.saveJobPhoto(jobId, photoUrl, uploadedBy, caption);
};

const getMaintenanceHistory = async (vehicleId,page) => {
    return await jobsRepo.getVehicleHistory(vehicleId,page);
};

const getDashboardData = async (user, paramWorkerId) => {
    let workerId = paramWorkerId ? Number(paramWorkerId) : null;
    if (user.role === 'mechanic') {
        const worker = await jobsRepo.getWorkerByUserId(user.id);
        if (!worker) throw require('../../../common/errors').httpError(400,"Worker profile not found.");
        if(paramWorkerId && Number(paramWorkerId)!==worker.id)
            throw require('../../../common/errors').httpError(403,'Access limited to your own worker record.');
        workerId = worker.id;
    }
    return await jobsRepo.getMechanicDashboard(workerId, user.id);
};

async function repairForBooking(client,bookingId,customerId){
 return (await client.query('SELECT j.status FROM job_cards j JOIN service_bookings b USING(booking_id) WHERE j.booking_id=$1 AND b.customer_id=$2',[bookingId,customerId])).rows[0];
}
module.exports = {repairForBooking,
    createJob,
    assignJob,
    getAssignedJobs,
    getSingleJob,
    editJob,
    saveJobInspection,
    changeJobStatus,
    savePhoto,
    getMaintenanceHistory,
    getDashboardData
};