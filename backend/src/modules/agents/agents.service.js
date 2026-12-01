const { generateLlamaResponse } = require("../../integrations/llama.service");
const { createNotification } = require("../notifications/notifications.service");
const agentsRepo = require("./agents.repository");

async function startConversation(userId, agentType) {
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

async function sendMessage(conversationId, userId, content) {
  const conv = await agentsRepo.findConversationByIdAndUser(
    conversationId,
    userId
  );

  if (!conv) {
    const err = new Error("Conversation not found");
    err.status = 404;
    throw err;
  }

  const { reply, state, completed } = await generateLlamaResponse({
    agentType: conv.agent_type,
    message: content,
    currentState: conv.state,
  });

  const turnResult = await agentsRepo.appendTurnAndUpdateState({
    conversationId,
    userContent: content,
    agentReply: reply,
    nextState: state,
    completed,
  });

  if (completed) {
    await createNotification({
      userId,
      type: "BOOKING_AGENT",
      title: "AI Booking Request Logged",
      message: `Your ${state.serviceType} request for ${state.preferredDate} has been recorded.`,
    });

    // Auto-create a follow-up maintenance reminder 90 days out in 004 table
    const nextDue = new Date();
    nextDue.setDate(nextDue.getDate() + 90);
    await agentsRepo.insertReminder({
      userId,
      vehicleInfo: state.vehicleModel || "Primary Vehicle",
      serviceType: `Follow-up: ${state.serviceType}`,
      dueDate: nextDue.toISOString().slice(0, 10),
      notes: "Auto-scheduled by Dab Automotive AI Booking Agent",
    });
  }

  return turnResult;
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