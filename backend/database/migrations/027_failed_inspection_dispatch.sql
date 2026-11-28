ALTER TABLE order_return_requests
  ADD COLUMN original_parcel_courier text,
  ADD COLUMN original_parcel_tracking text,
  ADD COLUMN original_parcel_dispatched_at timestamptz,
  ADD CONSTRAINT failed_parcel_dispatch_consistency CHECK (
    (original_parcel_dispatched_at IS NULL AND original_parcel_courier IS NULL AND original_parcel_tracking IS NULL)
    OR (original_parcel_dispatched_at IS NOT NULL AND inspection_passed IS FALSE
      AND original_parcel_courier IS NOT NULL AND original_parcel_tracking IS NOT NULL)
  );
