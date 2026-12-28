-- Existing accounts, and accounts created by staff, count as verified.
-- Self-registration sets this to false until the emailed code is entered.
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_verified boolean NOT NULL DEFAULT true;
