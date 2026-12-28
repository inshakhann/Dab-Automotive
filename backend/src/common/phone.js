const PHONE_MESSAGE =
  "Enter a valid phone number, for example 03001234567 or +923001234567.";

// Returns the number without spaces, dashes or brackets, or null if it is not a
// Pakistani mobile (03..., 923..., +923...) or an international number with +.
function normalizePhone(value) {
  if (typeof value !== "string") return null;
  const phone = value.trim().replace(/[\s()-]/g, "");
  if (/^(?:\+?92|0)3\d{9}$/.test(phone)) return phone;
  if (phone.startsWith("+923")) return null;
  return /^\+[1-9]\d{7,14}$/.test(phone) ? phone : null;
}

// Adds the shared phone check to an express-validator chain.
function phoneRule(chain) {
  return chain
    .isString()
    .withMessage("Phone must be provided as text.")
    .bail()
    .custom((value) => normalizePhone(value) !== null)
    .withMessage(PHONE_MESSAGE)
    .bail()
    .customSanitizer(normalizePhone);
}

module.exports = { PHONE_MESSAGE, normalizePhone, phoneRule };
