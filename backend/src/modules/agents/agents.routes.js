const express = require("express");
const authenticate = require("../../middleware/authenticate");
const validate = require("../../middleware/validate");
const controller = require("./agents.controller");
const {
  createConversationValidation,
  conversationIdValidation,
  postMessageValidation,
  createReminderValidation,
} = require("./agents.validation");

const router = express.Router();

router.use(authenticate);

// Conversations
router.get("/conversations", controller.getMyConversations);
router.post(
  "/conversations",
  createConversationValidation,
  validate,
  controller.createConversation
);
router.get(
  "/conversations/:id",
  conversationIdValidation,
  validate,
  controller.getConversationDetail
);
router.post(
  "/conversations/:id/messages",
  postMessageValidation,
  validate,
  controller.postMessage
);

// Service Reminders (004_reminders_and_chat.sql)
router.get("/reminders", controller.getMyReminders);
router.post(
  "/reminders",
  createReminderValidation,
  validate,
  controller.addReminder
);
router.delete(
  "/reminders/:id",
  conversationIdValidation,
  validate,
  controller.removeReminder
);

const {body,param}=require('express-validator');
router.post('/conversations/:id/book',param('id').isInt({min:1}),body('vehicle_id').isInt({min:1}),body('package_id').isInt({min:1}),body('start_time').isISO8601(),validate,async(req,res,next)=>{
 try{
 const {transaction}=require('../../common/database');
 const {httpError}=require('../../common/errors');
 const {getSetting}=require('../settings/settings.service');
 if(!await getSetting('agents.booking.enabled'))throw httpError(503,'Booking agent is disabled.');
 const result=await transaction(async client=>{
  await client.query('SELECT pg_advisory_xact_lock(874242,$1)',[Number(req.params.id)]);
  const conv=(await client.query("SELECT * FROM agent_conversations WHERE id=$1 AND user_id=$2 AND agent_type='BOOKING'",[req.params.id,req.user.id])).rows[0];
  if(!conv)throw httpError(404,'Booking conversation not found.');
  if(conv.state.booking_id)return {booking_id:conv.state.booking_id,already_booked:true};
  const customer=(await client.query('SELECT customer_id FROM customers WHERE user_id=$1',[req.user.id])).rows[0];
  if(!customer)throw httpError(400,'Create a customer profile first.');
  const booking=await require('../bookings/booking.service').createBooking(customer.customer_id,req.body.vehicle_id,req.body.package_id,req.body.start_time,client);
  await client.query("UPDATE agent_conversations SET state=state||$2::jsonb,updated_at=CURRENT_TIMESTAMP WHERE id=$1",[conv.id,JSON.stringify({booking_id:booking.booking_id,confirmed:true})]);
  await client.query("INSERT INTO notifications(user_id,type,title,message) VALUES($1,'BOOKING_AGENT','Service booking confirmed',$2)",[req.user.id,`Booking ${booking.booking_reference} has reserved your workshop slot.`]);
  return booking;
 });
 res.status(201).json({success:true,booking:result});
 }catch(e){next(e);}
});
module.exports = router;