-- No existing decision or stock transaction is rewritten.
ALTER TABLE parts_requisitions
  DROP CONSTRAINT parts_requisitions_status_check,
  ADD CONSTRAINT parts_requisitions_status_check
    CHECK (status IN ('Pending','Issued','Rejected','Cancelled'));
