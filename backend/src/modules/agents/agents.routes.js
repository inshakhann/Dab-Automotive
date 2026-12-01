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

module.exports = router;