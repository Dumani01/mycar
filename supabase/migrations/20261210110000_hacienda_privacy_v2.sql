-- Privacy policy v2 discloses the optional contributor lookup sent to Hacienda.
-- Digest: SHA-256 of the canonical UI paragraphs joined by two LF characters.
INSERT INTO mycar."policy_versions" ("id","kind","version_label","content_sha256","effective_at") VALUES
('ad24161f-216d-4e5b-9b6a-8d7e42c57f03','privacy','2026-12-10-v2','e69440e38ba253dda445df72018bdc0c4bc97e7ccd1a8dae78647fc58cb04319','2026-12-10 00:00:00')
ON CONFLICT ("kind","version_label") DO NOTHING;
