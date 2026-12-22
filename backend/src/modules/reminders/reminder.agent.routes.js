const express = require("express");
const authenticate = require("../../middleware/authenticate");
const controller = require("./reminder.agent.controller");

const router = express.Router();

router.use(authenticate);
router.get("/", controller.getMyReminders);
router.delete("/:id", controller.cancelReminder);

module.exports = router;
