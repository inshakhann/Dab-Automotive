const pool = require('../config/db');
const {httpError} = require('../common/errors');
const id = value => { const n=Number(value); if(!Number.isInteger(n)||n<1||n>2147483647) throw httpError(400,'A valid ID is required.'); return n; };
async function canAccessJob(user, jobId) {
 const {rows} = await pool.query(`SELECT j.id,c.user_id,w.user_id AS mechanic_user_id,w.status AS mechanic_status FROM job_cards j JOIN vehicles v ON v.vehicle_id=j.vehicle_id JOIN customers c ON c.customer_id=v.customer_id LEFT JOIN workers w ON w.id=j.assigned_worker_id WHERE j.id=$1`,[id(jobId)]);
 if(!rows.length) throw httpError(404,'Job not found.');
 if(['owner','administrator'].includes(user.role)||(user.role==='customer'&&rows[0].user_id===user.id)||(user.role==='mechanic'&&rows[0].mechanic_user_id===user.id&&rows[0].mechanic_status==='Active')) return;
 throw httpError(403,'You cannot access this job.');
}
const jobAccess = async(req,res,next)=>{try {await canAccessJob(req.user,req.params.jobId);next();}catch(e){next(e);}};
const invoiceAccess = async(req,res,next)=>{try {
 const {rows}=await pool.query('SELECT job_card_id FROM invoices WHERE id=$1',[id(req.params.invoiceId)]);
 if(!rows.length) throw httpError(404,'Invoice not found.');
 await canAccessJob(req.user,rows[0].job_card_id);next();
}catch(e){next(e);}};
const vehicleAccess = async(req,res,next)=>{try {
 const {rows}=await pool.query('SELECT c.user_id FROM vehicles v JOIN customers c ON c.customer_id=v.customer_id WHERE v.vehicle_id=$1',[id(req.params.vehicleId)]);
 if(!rows.length) throw httpError(404,'Vehicle not found.');
 if(!['owner','administrator'].includes(req.user.role)&&rows[0].user_id!==req.user.id) throw httpError(403,'You cannot access this vehicle.');next();
}catch(e){next(e);}};
module.exports={jobAccess,invoiceAccess,vehicleAccess,canAccessJob};
