const express = require("express");
const bayController = require("./bay.controller");
const validate = require("../../middleware/validate");
const { createBayValidation } = require("./bay.validation");

const router = express.Router();
const authenticate = require('../../middleware/authenticate');
const staff = require('../../middleware/allow-roles')('owner','administrator');

router.get("/", bayController.getAllBays);
router.post("/", authenticate, staff, createBayValidation, validate, bayController.createBay);

module.exports = router;