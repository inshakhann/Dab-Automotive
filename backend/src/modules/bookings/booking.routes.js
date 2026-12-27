const express = require("express");
const bookingController = require("./booking.controller");
const authenticate = require("../../middleware/authenticate");
const validate = require("../../middleware/validate");
const {
  bookingIdValidation,
  availableSlotsValidation,
  createBookingValidation,
  updateBookingValidation,
} = require("./booking.validation");

const router = express.Router();

router.use(authenticate);

// Workshop staff need to see customer bookings before creating job cards.
const staff=require('../../middleware/allow-roles')('owner','administrator');
const {body,param,query}=require('express-validator');
const {transaction,audit}=require('../../common/database');
const {httpError}=require('../../common/errors');
router.get('/admin',staff,query('limit').optional().isInt({min:1,max:100}).toInt(),validate,async(req,res,next)=>{
 try{const result=await require('../../config/db').query(`SELECT b.*,u.full_name,v.make,v.model,v.plate_no FROM service_bookings b JOIN customers c ON c.customer_id=b.customer_id JOIN users u ON u.id=c.user_id JOIN vehicles v ON v.vehicle_id=b.vehicle_id ORDER BY b.start_time DESC,b.booking_id DESC LIMIT $1 OFFSET $2`,[req.pagination.limit,req.pagination.offset]);res.json({success:true,data:result.rows});}catch(e){next(e);}
});
router.put('/:id/confirm',require('../../middleware/allow-roles')('owner'),param('id').isInt({min:1}).toInt(),validate,async(req,res,next)=>{
 try{const data=await transaction(async c=>{
 const row=(await c.query('SELECT * FROM service_bookings WHERE booking_id=$1 FOR UPDATE',[req.params.id])).rows[0];
 if(!row)throw httpError(404,'Booking not found.');
 if(row.status==='confirmed')return row;
 if(row.status!=='pending')throw httpError(409,'Only a pending booking can be confirmed.');
 const result=(await c.query("UPDATE service_bookings SET status='confirmed' WHERE booking_id=$1 RETURNING *",[row.booking_id])).rows[0];
 await audit(c,req.user.id,'booking.confirm','booking',row.booking_id,{});return result;
 });res.json({success:true,data});}catch(e){next(e);}
});

router.get('/assigned',require('../../middleware/allow-roles')('mechanic'),async(req,res,next)=>{
 try{res.json({success:true,data:(await require('../../config/db').query('SELECT b.*,p.pickup_address FROM service_bookings b JOIN job_cards j USING(booking_id) JOIN workers w ON w.id=j.assigned_worker_id LEFT JOIN pickup_requests p USING(booking_id) WHERE w.user_id=$1 ORDER BY b.start_time DESC,b.booking_id DESC LIMIT $2 OFFSET $3',[req.user.id,req.pagination.limit,req.pagination.offset])).rows});}catch(e){next(e);}
});
const editors=require('../../middleware/allow-roles')('owner','customer');
router.put('/:id',editors,updateBookingValidation,validate,bookingController.updateBooking);
router.put('/:id/cancel',editors,bookingIdValidation,validate,bookingController.cancelBooking);
router.use(require('../../middleware/allow-roles')('customer'));
router.get('/slots',availableSlotsValidation,validate,bookingController.getAvailableSlots);
router.get("/", bookingController.getAllBookings);
router.get("/available-slots", availableSlotsValidation, validate, bookingController.getAvailableSlots);
router.get("/:id", bookingIdValidation, validate, bookingController.getBookingById);
router.post("/", createBookingValidation, validate, bookingController.createBooking);
router.patch("/:id", updateBookingValidation, validate, bookingController.updateBooking);
router.delete("/:id", bookingIdValidation, validate, bookingController.cancelBooking);

module.exports = router;