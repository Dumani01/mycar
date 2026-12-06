-- Sesiones revocables. Aplicar después de 007. Tokens anteriores sin jti
-- requieren iniciar sesión nuevamente; no se modifica ninguna contraseña.
CREATE TABLE auth_sessions (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT (UTC_TIMESTAMP(3)),
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_auth_session_user (user_id,revoked_at,expires_at),
  INDEX idx_auth_session_expiry (expires_at),
  CONSTRAINT chk_auth_session_expiry CHECK (expires_at > created_at),
  CONSTRAINT chk_auth_session_revocation CHECK (revoked_at IS NULL OR revoked_at >= created_at)
) ENGINE=InnoDB;
