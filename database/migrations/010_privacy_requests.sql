-- Aplicar una vez después de 009. Conserva solicitudes históricas y no elimina datos.
ALTER TABLE privacy_requests
  ADD COLUMN client_key CHAR(36) NULL,
  ADD COLUMN request_note TEXT NULL,
  ADD COLUMN updated_at DATETIME(3) NULL,
  ADD UNIQUE KEY uq_privacy_client (user_id,client_key),
  ADD CONSTRAINT chk_privacy_request_note CHECK (request_note IS NULL OR CHAR_LENGTH(request_note) BETWEEN 10 AND 2000);
