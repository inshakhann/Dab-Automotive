const express = require("express");
const authenticate = require("../../middleware/authenticate");
const controller = require("./dashboard.controller");

const router = express.Router();

router.use(authenticate);

router.get("/customer", controller.getCustomerDashboard);

module.exports = router;