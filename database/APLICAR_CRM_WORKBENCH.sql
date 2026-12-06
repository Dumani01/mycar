USE mycar;
-- CRM administrativo. Aplicar una vez después de 004.
CREATE TABLE crm_contacts (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NULL UNIQUE,
  full_name VARCHAR(160) NULL,
  email VARCHAR(254) NULL UNIQUE,
  phone VARCHAR(32) NULL,
  stage VARCHAR(20) NOT NULL DEFAULT 'nuevo',
  created_by CHAR(36) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT chk_crm_stage CHECK (stage IN ('nuevo','seguimiento','habitual','inactivo')),
  CONSTRAINT chk_crm_identity CHECK ((user_id IS NOT NULL AND full_name IS NULL AND email IS NULL AND phone IS NULL) OR (user_id IS NULL AND full_name IS NOT NULL AND CHAR_LENGTH(TRIM(full_name)) > 0)),
  INDEX idx_crm_stage (stage,updated_at)
) ENGINE=InnoDB;

CREATE TABLE crm_activities (
  id CHAR(36) PRIMARY KEY,
  contact_id CHAR(36) NOT NULL,
  kind VARCHAR(10) NOT NULL,
  title VARCHAR(160) NOT NULL,
  body TEXT NULL,
  due_at DATETIME(3) NULL,
  completed_at DATETIME(3) NULL,
  completed_by CHAR(36) NULL,
  created_by CHAR(36) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (contact_id) REFERENCES crm_contacts(id),
  FOREIGN KEY (completed_by) REFERENCES users(id),
  FOREIGN KEY (created_by) REFERENCES users(id),
  CONSTRAINT chk_crm_kind CHECK (kind IN ('nota','tarea')),
  CONSTRAINT chk_crm_due CHECK ((kind='nota' AND due_at IS NULL AND completed_at IS NULL AND completed_by IS NULL) OR (kind='tarea' AND due_at IS NOT NULL)),
  CONSTRAINT chk_crm_completion CHECK ((completed_at IS NULL) = (completed_by IS NULL)),
  INDEX idx_crm_contact_activity (contact_id,created_at),
  INDEX idx_crm_pending (kind,completed_at,due_at)
) ENGINE=InnoDB;

SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA='mycar' AND TABLE_NAME IN ('crm_contacts','crm_activities');
