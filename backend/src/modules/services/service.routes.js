const express = require("express");
const serviceController = require("./service.controller");
const validate = require("../../middleware/validate");
const {
  serviceIdValidation,
  serviceBodyValidation,
} = require("./service.validation");

const router = express.Router();
const authenticate = require('../../middleware/authenticate');
const staff = require('../../middleware/allow-roles')('owner','administrator');

router.get("/", serviceController.getAllServices);
router.get("/:id", serviceIdValidation, validate, serviceController.getServiceById);
router.post("/", authenticate, staff, serviceBodyValidation, validate, serviceController.createService);
router.patch("/:id", authenticate, staff, serviceIdValidation, serviceBodyValidation, validate, serviceController.updateService);

module.exports = router;