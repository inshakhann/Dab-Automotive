const { param, query } = require("express-validator");

const listNotificationsValidation = [
  query("limit")
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage("Limit must be between 1 and 100.")
    .toInt(),
];

const notificationIdValidation = [
  param("id")
    .isInt({ min: 1, max: 2147483647 })
    .withMessage("A valid notification ID is required.")
    .toInt(),
];

module.exports = {
  listNotificationsValidation,
  notificationIdValidation,
};