const express = require("express");
const { rateLimit } = require("express-rate-limit");

const validate = require("../../middleware/validate");

const {
  forgotPassword,
  resetPassword,
} = require("./password-reset.controller");

const {
  verifyEmail,
  resendVerification,
} = require("./email-verification.controller");

const {
  forgotPasswordValidation,
  resetPasswordValidation,
  verifyEmailValidation,
} = require("./password-reset.validation");

const router = express.Router();

function createLimiter(limit, message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    validate: { xForwardedForHeader: false },
    message: {
      success: false,
      message,
    },
  });
}

const forgotLimiter = createLimiter(
  10,
  "Too many password-reset requests. Please try again later.",
);

const resetLimiter = createLimiter(
  20,
  "Too many reset attempts. Please try again later.",
);

const verifyLimiter = createLimiter(
  20,
  "Too many verification attempts. Please try again later.",
);

const resendLimiter = createLimiter(
  10,
  "Too many verification-code requests. Please try again later.",
);

router.post(
  "/verify-email",
  verifyLimiter,
  verifyEmailValidation,
  validate,
  verifyEmail,
);

router.post(
  "/resend-verification",
  resendLimiter,
  forgotPasswordValidation,
  validate,
  resendVerification,
);

router.post(
  "/forgot-password",
  forgotLimiter,
  forgotPasswordValidation,
  validate,
  forgotPassword,
);

router.post(
  "/reset-password",
  resetLimiter,
  resetPasswordValidation,
  validate,
  resetPassword,
);

module.exports = router;
