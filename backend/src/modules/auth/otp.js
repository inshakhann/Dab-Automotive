const crypto = require("crypto");

const otpSecret = process.env.OTP_SECRET;

if (!otpSecret || Buffer.byteLength(otpSecret, "utf8") < 32) {
  throw new Error("OTP_SECRET must contain at least 32 bytes. Check .env.");
}

const RESET = "";
const VERIFY_EMAIL = "verify-email:";

function generateOtp() {
  return String(crypto.randomInt(100000, 1000000));
}

// The purpose is part of the hash, so a code only works for what it was sent for.
function hashOtp(purpose, userId, otp) {
  return crypto
    .createHmac("sha256", otpSecret)
    .update(`${purpose}${userId}:${otp}`)
    .digest("hex");
}

function otpMatches(purpose, userId, submittedOtp, storedHash) {
  const submitted = Buffer.from(hashOtp(purpose, userId, submittedOtp), "hex");
  const stored = Buffer.from(storedHash, "hex");

  return (
    submitted.length === stored.length &&
    crypto.timingSafeEqual(submitted, stored)
  );
}

module.exports = { RESET, VERIFY_EMAIL, generateOtp, hashOtp, otpMatches };
