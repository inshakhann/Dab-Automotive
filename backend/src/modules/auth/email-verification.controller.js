const { matchedData } = require("express-validator");

const service = require("./email-verification.service");

async function verifyEmail(req, res, next) {
  try {
    const verified = await service.verifyEmail(
      matchedData(req, { locations: ["body"] }),
    );

    if (!verified) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired code. Request a new code if needed.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Email confirmed. You can now sign in.",
    });
  } catch (error) {
    next(error);
  }
}

function resendVerification(req, res) {
  const { email } = matchedData(req, { locations: ["body"] });

  // Same answer for every address, so this cannot reveal who has an account.
  res.status(202).json({
    success: true,
    message:
      "If this account still needs confirming, a new code will be sent. Please wait a minute before requesting another.",
  });

  service.queueVerificationCode(email);
}

module.exports = { verifyEmail, resendVerification };
