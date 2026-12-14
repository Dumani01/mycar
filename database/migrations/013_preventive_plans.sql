-- Optional MySQL compatibility for the preventive workflow.
CREATE TABLE IF NOT EXISTS preventive_plans (
  id CHAR(36) PRIMARY KEY,
  vehicle_id CHAR(36) NOT NULL,
  service_label VARCHAR(160) NOT NULL,
  model_year INT NOT NULL,
  market VARCHAR(80) NOT NULL,
  trim_name VARCHAR(120) NOT NULL,
  due_km BIGINT,
  due_on DATETIME(3),
  source_url VARCHAR(1024) NOT NULL,
  approved_by CHAR(36) NOT NULL,
  approved_at DATETIME(3) NOT NULL,
  is_active TINYINT NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  FOREIGN KEY (approved_by) REFERENCES users(id),
  INDEX idx_preventive_due (is_active,approved_at,id),
  CONSTRAINT chk_preventive_due CHECK (due_km IS NOT NULL OR due_on IS NOT NULL),
  CONSTRAINT chk_preventive_km CHECK (due_km IS NULL OR due_km BETWEEN 0 AND 4294967295),
  CONSTRAINT chk_preventive_source CHECK (source_url LIKE 'https://%' AND CHAR_LENGTH(TRIM(source_url)) >= 12),
  CONSTRAINT chk_preventive_active CHECK (is_active IN (0,1)),
  CONSTRAINT chk_preventive_label CHECK (CHAR_LENGTH(TRIM(service_label)) BETWEEN 3 AND 160)
) ENGINE=InnoDB;
