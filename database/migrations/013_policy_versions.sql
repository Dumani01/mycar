-- Seed the exact policy revisions required by account registration.
-- content_sha256 is the SHA-256 of the canonical UI paragraphs, UTF-8,
-- joined with two line feeds.
INSERT INTO policy_versions (id,kind,version_label,content_sha256,effective_at) VALUES
('ad24161f-216d-4e5b-9b6a-8d7e42c57f01','terms','2026-12-10-v1','854a41a7088157583bc3e7c140ed30dcfedf3251651fcef0f36e6e42ad9ff627','2026-12-10 00:00:00.000'),
('ad24161f-216d-4e5b-9b6a-8d7e42c57f02','privacy','2026-12-10-v1','09b32f0e93bb5d78973e0fe65337da96b4285cf7609ce2c001ecdacf7beaeb86','2026-12-10 00:00:00.000')
ON DUPLICATE KEY UPDATE id=id;
