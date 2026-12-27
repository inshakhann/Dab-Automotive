-- Actual settled receipts, not invoice/order totals. Legacy workforce timestamps are Pakistan local time.
CREATE VIEW insha_workshop_revenue AS SELECT id::text AS receipt_id,amount_paid AS amount,'PKR'::text AS currency,paid_at AT TIME ZONE 'Asia/Karachi' AS received_at FROM payments WHERE status='Paid';
CREATE VIEW insha_store_revenue AS SELECT id::text AS receipt_id,CASE WHEN kind='Refund' THEN -amount ELSE amount END AS amount,'PKR'::text AS currency,created_at AS received_at FROM store_payments;
CREATE VIEW insha_reporting_jobs AS SELECT j.id::text AS job_id,j.status,b.start_time AS scheduled_at,j.assigned_worker_id AS worker_id,j.bay_id::text AS bay_id FROM job_cards j JOIN service_bookings b ON b.booking_id=j.booking_id;
CREATE VIEW insha_reporting_bays AS SELECT bay_id::text,is_active FROM workshop_bays;
CREATE VIEW insha_reporting_orders AS SELECT id::text AS order_id,status,created_at AS placed_at,total_amount,'PKR'::text AS currency FROM orders;
CREATE VIEW insha_reporting_reviews AS SELECT r.id::text AS review_id,lower(s.sentiment_label) AS sentiment,r.created_at FROM reviews r LEFT JOIN review_sentiment s ON s.review_id=r.id;
