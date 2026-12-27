-- Historical odometers cannot be reconstructed from today's reading.
ALTER TABLE job_cards ADD COLUMN service_mileage integer CHECK(service_mileage>=0);
CREATE VIEW issued_job_parts AS
 SELECT r.job_card_id,jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,
 'quantity',i.quantity_issued,'unit_price',i.unit_price) ORDER BY i.id) AS parts
 FROM parts_requisitions r JOIN requisition_items i ON i.requisition_id=r.id
 JOIN parts p ON p.id=i.part_id WHERE r.status='Issued' AND i.quantity_issued>0 GROUP BY r.job_card_id;
DELETE FROM role_permissions rp USING roles r, permissions p
WHERE rp.permission_id=p.id AND rp.role_id=r.id AND
 ((p.name='reviews.moderate' AND r.name<>'owner') OR (p.name='audit_logs.read' AND r.name<>'administrator'));
ALTER TABLE pickup_requests ADD COLUMN distance_method text DEFAULT 'straight_line_estimate';
