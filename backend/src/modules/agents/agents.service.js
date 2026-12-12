const { generateLlamaResponse } = require("../../integrations/llama.service");
const { createNotification } = require("../notifications/notifications.service");
const agentsRepo = require("./agents.repository");

const {getSetting}=require('../settings/settings.service');
const {httpError}=require('../../common/errors');
async function enabled(type) {
  if (type === "GENERAL" && process.env.GENERAL_AI_QUALITY_APPROVED !== "true") {
    throw httpError(503, "The general assistant is unavailable pending quality review.");
  }
  if (!await getSetting(`agents.${type.toLowerCase()}.enabled`)) {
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

async function listUserConversations(userId) {
  return agentsRepo.findConversationsByUser(userId);
}

async function getConversationMessages(conversationId, userId) {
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
    conversationId
  );

  return { conversation, messages };
}

async function sendMessage(conversationId,userId,content){
 return require('../../common/database').transaction(async client=>{
  // Use the same conversation lock as actual booking confirmation.
  await client.query('SELECT pg_advisory_xact_lock(874242,$1)',[conversationId]);
  const conv=(await client.query('SELECT * FROM agent_conversations WHERE id=$1 AND user_id=$2',[conversationId,userId])).rows[0];
  if(!conv)throw httpError(404,'Conversation not found.');
  await enabled(conv.agent_type);
  const result=await generateLlamaResponse({agentType:conv.agent_type,message:content,currentState:conv.state});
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

async function listUserReminders(userId) {
  return agentsRepo.findRemindersByUser(userId);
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

module.exports = {
  startConversation,
  listUserConversations,
  getConversationMessages,
  sendMessage,
  createReminder,
  listUserReminders,
  deleteReminder,
};
