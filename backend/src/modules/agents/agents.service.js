const dialogue=require('./dialogue');

const agentsRepo = require("./agents.repository");

const {getSetting}=require('../settings/settings.service');
const {httpError}=require('../../common/errors');
async function enabled(type,client) {
  if (!await getSetting(`agents.${type.toLowerCase()}.enabled`,client)) {
    throw httpError(503, "This agent is disabled by the administrator.");
  }
}
async function startConversation(userId, agentType) {
  await enabled(agentType);
  const welcomeText =
    agentType === "BOOKING"
      ? "Hello! I am your Dab Automotive Booking Assistant. What service does your vehicle need today?"
      : "Hello! I am the Dab Automotive AI Support Agent. How can I help with your vehicle or spare parts today?";

  return agentsRepo.createConversationWithWelcome(
    userId,
    agentType,
    welcomeText
  );
}

async function listUserConversations(userId,page) {
  return agentsRepo.findConversationsByUser(userId,page);
}

async function getConversationMessages(conversationId, userId,page) {
  const conversation = await agentsRepo.findConversationByIdAndUser(
    conversationId,
    userId
  );

  if (!conversation) {
    const err = new Error("Conversation not found");
    err.status = 404;
    throw err;
  }

  const messages = await agentsRepo.findMessagesByConversationId(
    conversationId,page
  );

  return { conversation, messages };
}

async function sendMessage(conversationId,userId,content,expectedType){
 return require('../../common/database').transaction(async client=>{
  // Use the same conversation lock as actual booking confirmation.
  await client.query('SELECT pg_advisory_xact_lock(874242,$1)',[conversationId]);
  const conv=(await client.query('SELECT * FROM agent_conversations WHERE id=$1 AND user_id=$2',[conversationId,userId])).rows[0];
  if(!conv||(expectedType&&conv.agent_type!==expectedType))throw httpError(404,'Conversation not found.');
  await enabled(conv.agent_type,client);
  const result=conv.agent_type==='BOOKING'
   ?await dialogue.booking(client,userId,content,conv.state)
   :await dialogue.general(client,userId,content);
  return agentsRepo.appendTurnAndUpdateState({conversationId,userContent:content,agentReply:result.reply,nextState:result.state,completed:result.completed},client);
 });
}

async function createReminder({ userId, vehicleInfo, serviceType, dueDate, notes }) {
  return agentsRepo.insertReminder({
    userId,
    vehicleInfo,
    serviceType,
    dueDate,
    notes,
  });
}

async function listUserReminders(userId,page) {
  return agentsRepo.findRemindersByUser(userId,page);
}

async function deleteReminder(reminderId, userId) {
  const deleted = await agentsRepo.deleteReminderById(reminderId, userId);
  if (!deleted) {
    const err = new Error("Reminder not found");
    err.status = 404;
    throw err;
  }
  return deleted;
}

module.exports = {enabled,
  startConversation,
  listUserConversations,
  getConversationMessages,
  sendMessage,
  createReminder,
  listUserReminders,
  deleteReminder,
};
