-- Solicitudes de cambio de cita; propietario solicita y administrador decide.
-- Aplicar una vez después de 006. No cambia citas ni solicitudes existentes.
CREATE TABLE appointment_changes (
  id CHAR(36) PRIMARY KEY,
  request_id CHAR(36) NOT NULL,
  base_appointment_id CHAR(36) NOT NULL,
  requested_by CHAR(36) NOT NULL,
  kind VARCHAR(12) NOT NULL,
  scheduled_at DATETIME(3) NULL,
  reason VARCHAR(1500) NOT NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'pending',
  decision_note VARCHAR(2000) NULL,
  decided_by CHAR(36) NULL,
  decided_at DATETIME(3) NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  pending_request_id CHAR(36) GENERATED ALWAYS AS (CASE WHEN status='pending' THEN request_id ELSE NULL END) STORED,
  FOREIGN KEY (request_id) REFERENCES service_requests(id),
  FOREIGN KEY (base_appointment_id) REFERENCES appointments(id),
  FOREIGN KEY (requested_by) REFERENCES users(id),
  FOREIGN KEY (decided_by) REFERENCES users(id),
  UNIQUE KEY uq_appointment_change_pending (pending_request_id),
  INDEX idx_appointment_change_history (request_id,created_at),
  CONSTRAINT chk_appointment_change_kind CHECK ((kind='cancel' AND scheduled_at IS NULL) OR (kind='reschedule' AND scheduled_at IS NOT NULL)),
  CONSTRAINT chk_appointment_change_reason CHECK (CHAR_LENGTH(TRIM(reason)) BETWEEN 5 AND 1500),
  CONSTRAINT chk_appointment_change_decision CHECK ((status='pending' AND decided_by IS NULL AND decided_at IS NULL AND decision_note IS NULL) OR (status IN ('approved','rejected') AND decided_by IS NOT NULL AND decided_at IS NOT NULL))
) ENGINE=InnoDB;
