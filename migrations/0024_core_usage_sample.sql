-- One measurement a day of what Manifold stores, so the dashboard and the usage page can draw how
-- it grew. Housekeeping writes today's row and removes rows past the retention.
CREATE TABLE usage_sample (
	day date PRIMARY KEY,
	database_bytes bigint NOT NULL CHECK (database_bytes >= 0),
	upload_bytes bigint NOT NULL CHECK (upload_bytes >= 0),
	-- Null where the system cannot tell the size of the disk that holds the uploads.
	disk_used_bytes bigint CHECK (disk_used_bytes >= 0),
	disk_total_bytes bigint CHECK (disk_total_bytes >= 0),
	created_at timestamptz NOT NULL DEFAULT now(),
	updated_at timestamptz NOT NULL DEFAULT now()
);
