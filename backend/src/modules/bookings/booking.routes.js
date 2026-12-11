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
 try{const result=await require('../../config/db').query(`SELECT b.*,u.full_name,v.make,v.model,v.plate_no FROM service_bookings b JOIN customers c ON c.customer_id=b.customer_id JOIN users u ON u.id=c.user_id JOIN vehicles v ON v.vehicle_id=b.vehicle_id ORDER BY b.start_time DESC LIMIT $1`,[req.query.limit||100]);res.json({success:true,data:result.rows});}catch(e){next(e);}
});
router.put('/:id/confirm',staff,param('id').isInt({min:1}).toInt(),validate,async(req,res,next)=>{
 try{const data=await transaction(async c=>{
 const row=(await c.query('SELECT * FROM service_bookings WHERE booking_id=$1 FOR UPDATE',[req.params.id])).rows[0];
 if(!row)throw httpError(404,'Booking not found.');
 if(row.status==='confirmed')return row;
 if(row.status!=='pending')throw httpError(409,'Only a pending booking can be confirmed.');
 const result=(await c.query("UPDATE service_bookings SET status='confirmed' WHERE booking_id=$1 RETURNING *",[row.booking_id])).rows[0];
 await audit(c,req.user.id,'booking.confirm','booking',row.booking_id,{});return result;
 });res.json({success:true,data});}catch(e){next(e);}
});

router.get("/", bookingController.getAllBookings);
router.get("/available-slots", availableSlotsValidation, validate, bookingController.getAvailableSlots);
router.get("/:id", bookingIdValidation, validate, bookingController.getBookingById);
router.post("/", createBookingValidation, validate, bookingController.createBooking);
router.patch("/:id", updateBookingValidation, validate, bookingController.updateBooking);
router.delete("/:id", bookingIdValidation, validate, bookingController.cancelBooking);

module.exports = router;