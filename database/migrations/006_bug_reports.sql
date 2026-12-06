-- Reportes internos de problemas, después de 005.
CREATE TABLE bug_reports (
  id CHAR(36) PRIMARY KEY,
  reporter_id CHAR(36) NOT NULL,
  client_key CHAR(36) NOT NULL,
  title VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  category VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'recibido',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  FOREIGN KEY (reporter_id) REFERENCES users(id),
  UNIQUE KEY uq_report_retry (reporter_id,client_key),
  INDEX idx_report_user_date (reporter_id,created_at),
  INDEX idx_report_status_date (status,created_at),
  CONSTRAINT chk_report_category CHECK (category IN ('visual','funcional','seguridad','otro')),
  CONSTRAINT chk_report_status CHECK (status IN ('recibido','en_revision','resuelto')),
  CONSTRAINT chk_report_length CHECK (CHAR_LENGTH(title) BETWEEN 5 AND 120 AND CHAR_LENGTH(description) BETWEEN 20 AND 4000)
) ENGINE=InnoDB;
