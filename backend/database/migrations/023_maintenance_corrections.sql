CREATE TABLE maintenance_corrections (
  id serial PRIMARY KEY,
  job_id integer NOT NULL REFERENCES job_cards(id),
  actor_id integer NOT NULL REFERENCES users(id),
  author_role text NOT NULL CHECK(author_role IN ('owner','mechanic')),
  correction text NOT NULL CHECK(length(trim(correction)) BETWEEN 1 AND 1200),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(job_id,actor_id,correction)
);
