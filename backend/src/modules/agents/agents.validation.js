const { body, param } = require("express-validator");

const createConversationValidation = [
  body("agent_type")
    .optional()
    .isIn(["BOOKING", "GENERAL"])
    .withMessage("agent_type must be BOOKING or GENERAL."),
];

const conversationIdValidation = [
  param("id").isInt({ min: 1 }).withMessage("Valid ID is required.").toInt(),
];

const postMessageValidation = [
  param("id").isInt({ min: 1 }).withMessage("Valid conversation ID is required.").toInt(),
  body("content")
    .isString()
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage("Message content is required (1-2000 chars)."),
];

const createReminderValidation = [
  body("service_type")
    .isString()
    .trim()
    .isLength({ min: 2, max: 120 })
    .withMessage("service_type is required."),
  body("due_date")
    .isISO8601()
    .withMessage("due_date must be a valid YYYY-MM-DD date."),
  body("vehicle_info").optional().isString().trim().isLength({ max: 120 }),
  body("notes").optional().isString().trim().isLength({ max: 500 }),
];

module.exports = {
  createConversationValidation,
  conversationIdValidation,
  postMessageValidation,
  createReminderValidation,
};