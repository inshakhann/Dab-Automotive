DO $$
BEGIN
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
      MESSAGE = 'Active job bay assignments do not match active booking reservations; manual review is required.';
  END IF;
END $$;
