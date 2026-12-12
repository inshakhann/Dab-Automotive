-- Provider acceptance is distinct from receipt by the customer.
ALTER TABLE reminders ADD COLUMN channel_results JSONB NOT NULL DEFAULT '{}';
