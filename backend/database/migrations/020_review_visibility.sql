-- Before this migration, flagging also hid the review.
ALTER TABLE reviews ADD COLUMN is_hidden boolean NOT NULL DEFAULT false;
UPDATE reviews SET is_hidden=true WHERE is_flagged;
