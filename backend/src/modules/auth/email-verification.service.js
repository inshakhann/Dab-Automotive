const otpRepository = require("./password-reset.repository");
const repository = require("./email-verification.repository");
const { VERIFY_EMAIL, generateOtp, hashOtp, otpMatches } = require("./otp");
const email = require("../../integrations/email.service");

// On by default only with Brevo, the mail mode that works on hosts that block
// SMTP. Otherwise a server without working mail would lock new customers out.
function verificationEnabled() {
  const setting = process.env.EMAIL_VERIFICATION_REQUIRED;
  if (setting === "true") return true;
  if (setting === "false") return false;
  return process.env.MAIL_MODE === "brevo";
}

async function verificationRequired() {
  if (!verificationEnabled()) return false;
  if (await repository.hasColumn()) return true;

  console.warn(
    "Email verification is off until migration 027_email_verification.sql is applied.",
  );
  return false;
}

function canVerify(user) {
  return user && ["active", "pending"].includes(user.status);
}

async function sendVerificationCode(address) {
  const delivery = await otpRepository.withResetUser(
    address,
    async (user, client) => {
      if (
        !canVerify(user) ||
        !(await repository.needsVerification(client, user.id)) ||
        !(await otpRepository.canIssueOtp(client, user.id))
      ) {
        return null;
      }

      const otp = generateOtp();

      await otpRepository.invalidateUserOtps(client, user.id);

      const record = await otpRepository.createOtp(
        client,
        user.id,
        hashOtp(VERIFY_EMAIL, user.id, otp),
      );

      return { otpId: record.id, email: user.email, otp };
    },
  );

  if (!delivery) return;

  try {
    await email.sendEmailVerificationOtp(delivery.email, delivery.otp);
  } catch (error) {
    // A code that could not be delivered must not remain usable.
    await otpRepository.invalidateOtpById(delivery.otpId);
    throw error;
  }
}

// Runs after the HTTP response, so slow or failing mail never breaks sign-up.
function queueVerificationCode(address) {
  setImmediate(async () => {
    try {
      await sendVerificationCode(address);
    } catch (error) {
      console.error(
        "Verification email failed. Check database, internet and email settings.",
        error.code || error.name,
      );
    }
  });
}

async function verifyEmail(data) {
  return otpRepository.withResetUser(data.email, async (user, client) => {
    if (
      !canVerify(user) ||
      !(await repository.needsVerification(client, user.id))
    ) {
      return false;
    }

    const record = await otpRepository.findLatestOtp(client, user.id);

    if (!record || record.used_at || !record.is_valid || record.attempts >= 5) {
      return false;
    }

    if (!otpMatches(VERIFY_EMAIL, user.id, data.otp, record.otp_hash)) {
      await otpRepository.recordWrongOtp(client, record.id);
      return false;
    }

    await otpRepository.invalidateUserOtps(client, user.id);
    await repository.markVerified(client, user.id);

    return true;
  });
}

module.exports = {
  verificationEnabled,
  verificationRequired,
  queueVerificationCode,
  verifyEmail,
};
