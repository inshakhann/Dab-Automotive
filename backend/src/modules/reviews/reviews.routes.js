const express = require("express");
const { body, param, query } = require("express-validator");
const authenticate = require("../../middleware/authenticate");

const validate = require("../../middleware/validate");
const controller = require("./reviews.controller");

const router = express.Router();

// Scoped GET reviews (supports ?target_type=PRODUCT|SERVICE&product_id=1&lang=en|ur)
router.get(
  "/",
  authenticate, require("../../middleware/allow-roles")("customer","owner","administrator","store_manager"),
  query('hidden').optional().isIn(['true','false']).custom((v,{req})=>v!=='true'||req.user.role==='owner'),
  query("target_type")
    .optional()
    .isIn(["PRODUCT", "SERVICE"])
    .withMessage("target_type must be PRODUCT or SERVICE."),
  query("product_id").optional().isInt({ min: 1 }).toInt(),
  query("booking_id").optional().isInt({ min: 1 }).toInt(),
  query("lang")
    .optional()
    .isIn(["en", "ur"])
    .withMessage("lang must be en or ur."),
  validate,
  controller.getReviews
);

// Authenticated customer submits a review -> triggers BERT sentiment analysis
router.post(
  "/",
  authenticate,
  require("../../middleware/allow-roles")("customer"),
  body("target_type")
    .isIn(["PRODUCT", "SERVICE"])
    .withMessage("target_type must be PRODUCT or SERVICE."),
  body("product_id").optional({ nullable: true }).isInt({ min: 1 }).toInt(),
  body("booking_id").optional({ nullable: true }).isInt({ min: 1 }).toInt(),
  body("rating")
    .isInt({ min: 1, max: 5 })
    .withMessage("Rating must be between 1 and 5.")
    .toInt(),
  body("comment")
    .isString()
    .trim()
    .isLength({ min: 3, max: 2000 })
    .withMessage("Comment must be between 3 and 2000 characters."),
  validate,
  controller.submitReview
);

// Owner/Admin aggregated BERT sentiment insights
router.get(
  "/insights",
  authenticate,
  require("../../middleware/allow-roles")("owner","administrator","store_manager"),
  query('sentiment').optional().isIn(['POSITIVE','NEGATIVE','NEUTRAL']),
  ...['product_id','booking_id'].map(k=>query(k).optional().isInt({min:1,max:2147483647})),
  ...['start_date','end_date'].map(k=>query(k).optional().isDate({format:'YYYY-MM-DD',strictMode:true})),
  validate,controller.getInsights
);

// Reporting a review does not change visibility.
router.put('/:id/visibility',authenticate,require('../../middleware/allow-roles')('owner'),
  param('id').isInt({min:1,max:2147483647}).toInt(),body('hidden').custom(v=>typeof v==='boolean'),
  validate,controller.changeVisibility);
for(const method of ["put","patch"])router[method](
  "/:id/flag",
  authenticate,
  require("../../middleware/allow-roles")("owner","store_manager"),
  param("id").isInt({ min: 1,max:2147483647 }).toInt(),
  body("reason")
    .isString()
    .trim()
    .isLength({ min: 3, max: 500 })
    .withMessage("Flag reason is required."),
  validate,
  controller.moderateReview
);

module.exports = router;