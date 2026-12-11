const express = require("express");
const authenticate = require("../../middleware/authenticate");
const validate = require("../../middleware/validate");
const controller = require("./notifications.controller");
const {
  listNotificationsValidation,
  notificationIdValidation,
} = require("./notifications.validation");

const router = express.Router();

router.use(authenticate);

router.get(
  "/",
  listNotificationsValidation,
  validate,
  controller.getMyNotifications
);

router.patch("/read-all", controller.markAllRead);

router.patch(
  "/:id/read",
  notificationIdValidation,
  validate,
  controller.markOneRead
);

router.delete(
  "/:id",
  notificationIdValidation,
  validate,
  controller.deleteOneNotification
);

module.exports = router;