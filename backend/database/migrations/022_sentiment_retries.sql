-- Only future failed provider attempts are eligible. Never replay historical reviews.
CREATE TABLE review_analysis_queue (
  review_id integer PRIMARY KEY REFERENCES reviews(id) ON DELETE CASCADE,
  attempts smallint NOT NULL DEFAULT 0 CHECK (attempts BETWEEN 0 AND 3),
  due_at timestamptz NOT NULL DEFAULT now() + interval '1 minute'
);
CREATE INDEX review_analysis_due ON review_analysis_queue(due_at) WHERE attempts < 3;
