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

const customerOnly=require('../../middleware/allow-roles')('customer');
function optionalCustomer(req,res,next){
 if(!req.get('Authorization'))return next();
 return authenticate(req,res,error=>error?next(error):customerOnly(req,res,next));
}
router.post('/general/message',optionalCustomer,require('express-validator').body('content').isString().trim().isLength({min:1,max:2000}),validate,async(req,res,next)=>{
 try{
  await require('./agents.service').enabled('GENERAL');
  const result=await require('./dialogue').general(require('../../config/db'),req.user?.id,req.body.content);
  res.json({success:true,...result});
 }catch(e){next(e);}
});
router.use(authenticate, require("../../middleware/allow-roles")("customer"));

router.post('/booking/message',require('express-validator').body('conversation_id').optional().isInt({min:1,max:2147483647}),
 require('express-validator').body('content').isString().trim().isLength({min:1,max:2000}),validate,async(req,res,next)=>{
 try{
  const service=require('./agents.service');
  const id=req.body.conversation_id || (await service.startConversation(req.user.id,'BOOKING')).conversation.id;
  const turn=await service.sendMessage(id,req.user.id,req.body.content,'BOOKING');
  res.status(201).json({success:true,...turn});
 }catch(e){next(e);}
});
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
router.post('/conversations/:id/book',param('id').isInt({min:1}),body('confirmed').custom(v=>v===true),body('confirmation_id').isUUID(),validate,async(req,res,next)=>{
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
  const d=conv.state.draft;
  if(!d||conv.state.confirmation_id!==req.body.confirmation_id||
     ['vehicle_id','package_id','start_time','location'].some(k=>req.body[k]!==undefined && req.body[k]!==d[k]))
    throw httpError(409,'Review the latest complete summary first.');
  const valid=await client.query('SELECT 1 FROM vehicles v CROSS JOIN service_packages p WHERE v.vehicle_id=$1 AND v.plate_no=$2 AND p.package_id=$3 AND p.price=$4 AND p.name=$5 AND p.is_active AND NOT v.is_deleted FOR SHARE',[d.vehicle_id,d.plate,d.package_id,d.price,d.name]);
  if(!valid.rowCount)throw httpError(409,'Details changed. Request a fresh summary.');
  const customer=(await client.query('SELECT customer_id FROM customers WHERE user_id=$1',[req.user.id])).rows[0];
  if(!customer)throw httpError(400,'Create a customer profile first.');
  const booking=await require('../bookings/booking.service').createBooking(customer.customer_id,d.vehicle_id,d.package_id,d.start_time,client);
  await client.query("UPDATE agent_conversations SET state=state||$2::jsonb,updated_at=CURRENT_TIMESTAMP WHERE id=$1",[conv.id,JSON.stringify({booking_id:booking.booking_id,confirmed:true})]);
  await client.query("INSERT INTO notifications(user_id,type,title,message) VALUES($1,'BOOKING_AGENT','Service booking confirmed',$2)",[req.user.id,`Booking ${booking.booking_reference} has reserved your workshop slot.`]);
  return booking;
 });
 res.status(201).json({success:true,booking:result});
 }catch(e){next(e);}
});
module.exports = router;