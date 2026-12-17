const express = require("express");
const pickupController = require("./pickup.controller");
const authenticate = require("../../middleware/authenticate");
const validate = require("../../middleware/validate");
const {
  estimatePickupValidation,
  createPickupValidation,
} = require("./pickup.validation");

const router = express.Router();

router.use(authenticate);

router.post("/estimate", require("../../middleware/allow-roles")("customer"), estimatePickupValidation, validate, pickupController.estimatePickup);
router.post("/", require("../../middleware/allow-roles")("customer"), createPickupValidation, validate, pickupController.createPickupRequest);

const staff=require('../../middleware/allow-roles')('owner','administrator');
const {param,body}=require('express-validator');
const {transaction,audit}=require('../../common/database');
const {httpError}=require('../../common/errors');
router.get('/',require('../../middleware/allow-roles')('owner','administrator','customer'),async(req,res,next)=>{try{
 const all=['owner','administrator'].includes(req.user.role);
 const result=await require('../../config/db').query('SELECT p.* FROM pickup_requests p JOIN customers c ON c.customer_id=p.customer_id WHERE $1::boolean OR c.user_id=$2 ORDER BY p.pickup_id DESC LIMIT $3 OFFSET $4',[all,req.user.id,req.pagination.limit,req.pagination.offset]);
 res.json({success:true,data:result.rows});
}catch(e){next(e);}});
router.put('/:id/status',require('../../middleware/allow-roles')('owner'),param('id').isInt({min:1}).toInt(),body('status').isIn(['confirmed','picked_up','cancelled']),validate,async(req,res,next)=>{try{
 const data=await transaction(async c=>{
 // Lock booking/job before pickup to use the same order as invoice completion.
 const target=(await c.query('SELECT booking_id FROM pickup_requests WHERE pickup_id=$1',[req.params.id])).rows[0];
 if(!target)throw httpError(404,'Pickup not found.');
 const job=(await c.query('SELECT status FROM job_cards WHERE booking_id=$1 FOR UPDATE',[target.booking_id])).rows[0];
 const row=(await c.query('SELECT * FROM pickup_requests WHERE pickup_id=$1 FOR UPDATE',[req.params.id])).rows[0];
 const allowed={pending:['confirmed','cancelled'],confirmed:['picked_up','cancelled'],picked_up:[],cancelled:[]};
 if(!allowed[row.status].includes(req.body.status))throw httpError(409,'Invalid pickup status transition.');
 if(job?.status==='Completed')throw httpError(409,'Completed-job pickup charges are already invoiced.');
 const updated=(await c.query('UPDATE pickup_requests SET status=$2,updated_at=now() WHERE pickup_id=$1 RETURNING *',[row.pickup_id,req.body.status])).rows[0];
 await audit(c,req.user.id,'pickup.status.update','pickup',row.pickup_id,{from:row.status,to:req.body.status});return updated;
 });res.json({success:true,data});
}catch(e){next(e);}});
module.exports = router;