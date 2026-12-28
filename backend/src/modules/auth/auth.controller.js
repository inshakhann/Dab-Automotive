const { matchedData } = require("express-validator");
const authService = require("./auth.service");
const { logAuthDatabaseError } = require("./auth.diagnostics");

async function register(req, res, next) {
  try {
    // Only use fields that passed our validation rules.
    const data = matchedData(req, { locations: ["body"] });

    const { verification_required, ...user } =
      await authService.registerUser(data);

    return res.status(201).json({
      success: true,
      message:
        (user.status === "pending"
          ? "Staff registration submitted. Approval is required."
          : "Customer registered successfully.") +
        (verification_required
          ? " Enter the code we emailed you to confirm your address."
          : ""),
      verification_required,
      user,
    });
  } catch (error) {
    // PostgreSQL's unique-email constraint prevents duplicates,
    // including simultaneous registration attempts.
    if (error.code === "23505" && error.constraint === "users_email_unique") {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists.",
      });
    }

    logAuthDatabaseError("auth.register", error);
    next(error);
  }
}

async function login(req, res, next) {
  try {
    const data = matchedData(req, {
      locations: ["body"],
    });

    const result = await authService.loginUser(data);

    if (result.error) {
      return res.status(result.error.status).json({
        success: false,
        message: result.error.message,
        ...(result.error.code ? { code: result.error.code } : {}),
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token_type: "Bearer",
      expires_in: 3600,
      access_token: result.access_token,
      user: result.user,
    });
  } catch (error) {
    logAuthDatabaseError("auth.login", error);
    next(error);
  }
}

async function logout(req, res, next) {
  try {
    await authService.revokeTokens(req.user.id);
    return res.status(200).json({
      success: true,
      message: "Signed out successfully.",
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  logout,
};
