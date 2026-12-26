ALTER TABLE reminders
  ADD COLUMN delivery_claim_token UUID,
  ADD COLUMN delivery_lease_until TIMESTAMPTZ,
  ADD COLUMN delivery_generation INTEGER NOT NULL DEFAULT 0
    CHECK (delivery_generation >= 0),
  ADD COLUMN retry_after TIMESTAMPTZ,
  ADD CONSTRAINT reminders_delivery_lease_pair_check
    CHECK ((delivery_claim_token IS NULL) = (delivery_lease_until IS NULL));

CREATE INDEX reminders_failed_retry_after_index
  ON reminders (retry_after, reminder_id)
  WHERE status = 'failed'
    AND reminder_type IN ('24_hours', '2_hours');
