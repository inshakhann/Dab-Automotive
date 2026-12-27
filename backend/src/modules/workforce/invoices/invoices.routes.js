// FILE: src/modules/workforce/invoices/invoices.routes.js
const express = require('express');
const router = express.Router();
const {invoiceAccess}=require('../../../middleware/resource-access');
const invoicesController = require('./invoices.controller');
const authenticate = require('../../../middleware/authenticate');
const authorize = require('../../../middleware/allow-roles');
const validate = require('../../../middleware/validate');
const { createInvoiceValidation, paymentValidation } = require('../workforce.validation');

router.post('/create', authenticate, authorize('owner'), createInvoiceValidation, validate, invoicesController.createInvoice);
router.get('/:invoiceId', authenticate, authorize('customer', 'owner', 'administrator'), invoiceAccess, invoicesController.getInvoice);
router.post('/:invoiceId/payments', authenticate, authorize('owner'), paymentValidation, validate, invoicesController.makePayment);
router.get('/:invoiceId/pdf', authenticate, authorize('customer', 'owner', 'administrator'), invoiceAccess, invoicesController.downloadInvoicePDF);

module.exports = router;