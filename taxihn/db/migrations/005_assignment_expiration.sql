ALTER TABLE trip_assignments ADD COLUMN expires_at timestamptz NOT NULL DEFAULT now()+interval '2 minutes';
ALTER TABLE trip_assignments ADD COLUMN responded_at timestamptz;
CREATE INDEX assignment_expiration ON trip_assignments(expires_at) WHERE responded_at IS NULL;
