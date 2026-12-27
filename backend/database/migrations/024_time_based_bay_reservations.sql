CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;

DO $$
DECLARE
  extension_schema TEXT;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM service_bookings a
    JOIN service_bookings b
      ON a.booking_id < b.booking_id
      AND a.bay_id = b.bay_id
      AND a.start_time < b.end_time
      AND a.end_time > b.start_time
    WHERE a.bay_id IS NOT NULL
      AND a.status IN ('pending', 'confirmed')
      AND b.status IN ('pending', 'confirmed')
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'Cannot enforce bay reservation exclusion while active bookings overlap.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM job_cards j
    JOIN service_bookings b ON b.booking_id = j.booking_id
    WHERE j.bay_id IS NOT NULL
      AND j.status NOT IN ('Completed', 'Cancelled')
      AND (
        b.bay_id IS DISTINCT FROM j.bay_id
        OR b.status NOT IN ('pending', 'confirmed')
      )
  ) THEN
    RAISE EXCEPTION USING
      ERRCODE = '23514',
      MESSAGE = 'Cannot enforce bay reservation exclusion while active job bays differ from booking reservations.';
  END IF;

  SELECT n.nspname
    INTO extension_schema
    FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
   WHERE e.extname = 'btree_gist';

  IF extension_schema IS NULL THEN
    RAISE EXCEPTION 'btree_gist extension is not available.';
  END IF;

  EXECUTE format(
    'ALTER TABLE service_bookings
       ADD CONSTRAINT service_bookings_active_bay_no_overlap
       EXCLUDE USING gist (
         bay_id %I.gist_int4_ops WITH =,
         tstzrange(start_time, end_time, ''[)'') WITH &&
       )
       WHERE (bay_id IS NOT NULL AND status IN (''pending'', ''confirmed''))',
    extension_schema
  );
END $$;

DROP INDEX IF EXISTS job_active_bay_unique;
