const bcrypt = require("bcrypt");

const repository = require("./password-reset.repository");

const { sendPasswordResetOtp } = require("../../integrations/email.service");

const { RESET, generateOtp, hashOtp, otpMatches } = require("./otp");
const { markVerified } = require("./email-verification.repository");

function canResetPassword(user) {
  return user && ["active", "pending"].includes(user.status);
}

async function requestPasswordReset(email) {
  const delivery = await repository.withResetUser(
    email,
    async (user, client) => {
      if (!canResetPassword(user)) {
        return null;
      }

      const allowed = await repository.canIssueOtp(client, user.id);

      if (!allowed) {
        return null;
      }

      const otp = generateOtp();

      const otpHash = hashOtp(RESET, user.id, otp);

      await repository.invalidateUserOtps(client, user.id);

      const record = await repository.createOtp(client, user.id, otpHash);

      return {
        otpId: record.id,
        email: user.email,
        otp,
      };
    },
  );

  if (!delivery) {
    return;
  }

  try {
    await sendPasswordResetOtp(delivery.email, delivery.otp);
  } catch (error) {
    // A code that could not be delivered must not remain usable.
    await repository.invalidateOtpById(delivery.otpId);
    throw error;
  }
}

async function resetPassword(data) {
  const passwordHash = await bcrypt.hash(data.new_password, 12);

  return repository.withResetUser(data.email, async (user, client) => {
    if (!canResetPassword(user)) {
      return false;
    }

    const record = await repository.findLatestOtp(client, user.id);

    if (!record || record.used_at || !record.is_valid || record.attempts >= 5) {
      return false;
    }

    if (!otpMatches(RESET, user.id, data.otp, record.otp_hash)) {
      await repository.recordWrongOtp(client, record.id);
      return false;
    }

    const applied = await repository.applyPasswordReset(
      client,
      user.id,
      record.id,
      passwordHash,
    );

    // The code arrived by email, so the address is proven too.
    if (applied) await markVerified(client, user.id);

    return applied;
  });
}

module.exports = {
  requestPasswordReset,
  resetPassword,
};
