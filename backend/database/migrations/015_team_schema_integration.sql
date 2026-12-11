-- Keeps booking reminders separate from user-defined maintenance reminders.
CREATE TABLE service_reminders (
 id SERIAL PRIMARY KEY,user_id INTEGER NOT NULL REFERENCES users(id),vehicle_info VARCHAR(120),
 service_type VARCHAR(120) NOT NULL,due_date DATE NOT NULL,notes VARCHAR(500),
 status VARCHAR(10) NOT NULL DEFAULT 'PENDING' CHECK(status IN ('PENDING','SENT','CANCELLED')),
 created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX service_reminders_due ON service_reminders(due_date) WHERE status='PENDING';
ALTER TABLE job_cards ADD CONSTRAINT job_booking_fk FOREIGN KEY(booking_id) REFERENCES service_bookings(booking_id);
ALTER TABLE job_cards ADD CONSTRAINT job_vehicle_fk FOREIGN KEY(vehicle_id) REFERENCES vehicles(vehicle_id);
ALTER TABLE job_cards ADD CONSTRAINT job_bay_fk FOREIGN KEY(bay_id) REFERENCES workshop_bays(bay_id);
ALTER TABLE job_cards ADD CONSTRAINT job_booking_unique UNIQUE(booking_id);
CREATE UNIQUE INDEX job_active_bay_unique ON job_cards(bay_id) WHERE bay_id IS NOT NULL AND status NOT IN ('Completed','Cancelled');
CREATE UNIQUE INDEX attendance_open_unique ON worker_attendance(worker_id) WHERE check_out_time IS NULL;
ALTER TABLE invoices ADD CONSTRAINT invoice_nonnegative CHECK(labour_cost>=0 AND parts_cost>=0 AND pickup_fee>=0 AND total_amount>=0);
ALTER TABLE payments ADD CONSTRAINT payment_positive CHECK(amount_paid>0);
ALTER TABLE reviews ADD CONSTRAINT review_booking_fk FOREIGN KEY(booking_id) REFERENCES service_bookings(booking_id);
ALTER TABLE reviews ADD CONSTRAINT review_target_required CHECK((target_type='SERVICE' AND booking_id IS NOT NULL AND product_id IS NULL) OR (target_type='PRODUCT' AND product_id IS NOT NULL AND booking_id IS NULL));
CREATE UNIQUE INDEX review_service_customer_unique ON reviews(user_id,booking_id) WHERE target_type='SERVICE';
CREATE UNIQUE INDEX review_product_customer_unique ON reviews(user_id,product_id) WHERE target_type='PRODUCT';
