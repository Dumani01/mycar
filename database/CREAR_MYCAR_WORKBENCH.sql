-- MyCar: ejecutar en MySQL Workbench sobre una base nueva.
-- No elimina bases existentes. Si mycar ya tiene tablas, usa las migraciones pendientes.
CREATE DATABASE IF NOT EXISTS mycar CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
USE mycar;

-- MyCar, MySQL 8.0. Aplicar sobre una base vacía seleccionada.
-- Fechas en UTC; importes DECIMAL; cada presupuesto usa una sola moneda.
SET NAMES utf8mb4;

CREATE TABLE roles (
  code VARCHAR(20) PRIMARY KEY,
  name VARCHAR(50) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE currencies (
  code CHAR(3) PRIMARY KEY,
  name VARCHAR(40) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE users (
  id CHAR(36) PRIMARY KEY,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  full_name VARCHAR(160) NOT NULL,
  phone VARCHAR(32),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3)
) ENGINE=InnoDB;

CREATE TABLE user_roles (
  user_id CHAR(36) NOT NULL,
  role_code VARCHAR(20) NOT NULL,
  assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  assigned_by CHAR(36),
  PRIMARY KEY (user_id, role_code),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (role_code) REFERENCES roles(code),
  FOREIGN KEY (assigned_by) REFERENCES users(id)
) ENGINE=InnoDB;

CREATE TABLE password_reset_tokens (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expires_at DATETIME(3) NOT NULL,
  used_at DATETIME(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_reset_user (user_id, expires_at)
) ENGINE=InnoDB;

CREATE TABLE policy_versions (
  id CHAR(36) PRIMARY KEY,
  kind VARCHAR(20) NOT NULL,
  version_label VARCHAR(30) NOT NULL,
  content_sha256 CHAR(64) NOT NULL,
  effective_at DATETIME(3) NOT NULL,
  UNIQUE KEY uq_policy_version (kind, version_label),
  CONSTRAINT chk_policy_kind CHECK (kind IN ('privacy', 'terms'))
) ENGINE=InnoDB;

CREATE TABLE consents (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  policy_version_id CHAR(36) NOT NULL,
  accepted_at DATETIME(3) NOT NULL,
  revoked_at DATETIME(3),
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (policy_version_id) REFERENCES policy_versions(id),
  UNIQUE KEY uq_consent (user_id, policy_version_id),
  CONSTRAINT chk_consent_dates CHECK (revoked_at IS NULL OR revoked_at >= accepted_at)
) ENGINE=InnoDB;

CREATE TABLE vehicles (
  id CHAR(36) PRIMARY KEY,
  owner_id CHAR(36) NOT NULL,
  make VARCHAR(80) NOT NULL,
  model VARCHAR(80) NOT NULL,
  model_year SMALLINT UNSIGNED NOT NULL,
  plate VARCHAR(24) NOT NULL,
  vin CHAR(17),
  photo_url VARCHAR(1024),
  photo_author VARCHAR(160),
  photo_source_url VARCHAR(1024),
  photo_license VARCHAR(100),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  FOREIGN KEY (owner_id) REFERENCES users(id),
  UNIQUE KEY uq_vehicle_owner_plate (owner_id, plate),
  INDEX idx_vehicle_vin (vin),
  CONSTRAINT chk_vehicle_year CHECK (model_year BETWEEN 1886 AND 2100)
) ENGINE=InnoDB;

CREATE TABLE mileage_readings (
  id CHAR(36) PRIMARY KEY,
  vehicle_id CHAR(36) NOT NULL,
  value_km INT UNSIGNED NOT NULL,
  source VARCHAR(20) NOT NULL DEFAULT 'declared',
  recorded_by CHAR(36) NOT NULL,
  recorded_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  FOREIGN KEY (recorded_by) REFERENCES users(id),
  INDEX idx_mileage_vehicle_date (vehicle_id, recorded_at),
  CONSTRAINT chk_mileage_source CHECK (source IN ('declared', 'obd_verified'))
) ENGINE=InnoDB;

CREATE TABLE service_catalog (
  id CHAR(36) PRIMARY KEY,
  code VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  description TEXT,
  estimated_minutes SMALLINT UNSIGNED,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT chk_service_duration CHECK (estimated_minutes IS NULL OR estimated_minutes > 0)
) ENGINE=InnoDB;

CREATE TABLE service_prices (
  service_id CHAR(36) NOT NULL,
  currency_code CHAR(3) NOT NULL,
  unit_price DECIMAL(14,2) NOT NULL,
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (service_id, currency_code),
  FOREIGN KEY (service_id) REFERENCES service_catalog(id),
  FOREIGN KEY (currency_code) REFERENCES currencies(code),
  CONSTRAINT chk_service_price CHECK (unit_price >= 0)
) ENGINE=InnoDB;

CREATE TABLE service_requests (
  id CHAR(36) PRIMARY KEY,
  requester_id CHAR(36) NOT NULL,
  vehicle_id CHAR(36) NOT NULL,
  requested_service_id CHAR(36),
  subject VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  preferred_at DATETIME(3),
  status VARCHAR(20) NOT NULL DEFAULT 'requested',
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
  FOREIGN KEY (requester_id) REFERENCES users(id),
  FOREIGN KEY (vehicle_id) REFERENCES vehicles(id),
  FOREIGN KEY (requested_service_id) REFERENCES service_catalog(id),
  INDEX idx_requests_status_date (status, created_at),
  INDEX idx_requests_requester (requester_id, created_at),
  CONSTRAINT chk_request_status CHECK (status IN ('requested', 'confirmed', 'cancelled'))
) ENGINE=InnoDB;

CREATE TABLE appointments (
  id CHAR(36) PRIMARY KEY,
  request_id CHAR(36) NOT NULL,
  version_no SMALLINT UNSIGNED NOT NULL,
  scheduled_at DATETIME(3) NOT NULL,
  estimated_minutes SMALLINT UNSIGNED,
  status VARCHAR(20) NOT NULL,
  decided_by CHAR(36),
  decided_at DATETIME(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (request_id) REFERENCES service_requests(id),
  FOREIGN KEY (decided_by) REFERENCES users(id),
  UNIQUE KEY uq_appointment_version (request_id, version_no),
  INDEX idx_appointments_schedule (scheduled_at, status),
  CONSTRAINT chk_appointment_status CHECK (status IN ('proposed', 'confirmed', 'cancelled', 'superseded')),
  CONSTRAINT chk_appointment_duration CHECK (estimated_minutes IS NULL OR estimated_minutes > 0)
) ENGINE=InnoDB;

CREATE TABLE estimates (
  id CHAR(36) PRIMARY KEY,
  request_id CHAR(36) NOT NULL,
  version_no SMALLINT UNSIGNED NOT NULL,
  currency_code CHAR(3) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'draft',
  created_by CHAR(36) NOT NULL,
  sent_at DATETIME(3),
  decided_by CHAR(36),
  decided_at DATETIME(3),
  valid_until DATETIME(3),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (request_id) REFERENCES service_requests(id),
  FOREIGN KEY (currency_code) REFERENCES currencies(code),
  FOREIGN KEY (created_by) REFERENCES users(id),
  FOREIGN KEY (decided_by) REFERENCES users(id),
  UNIQUE KEY uq_estimate_version (request_id, version_no),
  UNIQUE KEY uq_estimate_request (id, request_id),
  INDEX idx_estimate_status (status, created_at),
  CONSTRAINT chk_estimate_status CHECK (status IN ('draft', 'sent', 'approved', 'rejected', 'superseded'))
) ENGINE=InnoDB;

CREATE TABLE estimate_lines (
  id CHAR(36) PRIMARY KEY,
  estimate_id CHAR(36) NOT NULL,
  service_id CHAR(36),
  position_no SMALLINT UNSIGNED NOT NULL,
  description VARCHAR(255) NOT NULL,
  quantity DECIMAL(10,2) NOT NULL,
  unit_price DECIMAL(14,2) NOT NULL,
  vat_rate DECIMAL(5,4) NOT NULL DEFAULT 0.1300,
  FOREIGN KEY (estimate_id) REFERENCES estimates(id),
  FOREIGN KEY (service_id) REFERENCES service_catalog(id),
  UNIQUE KEY uq_estimate_line_position (estimate_id, position_no),
  CONSTRAINT chk_estimate_quantity CHECK (quantity > 0),
  CONSTRAINT chk_estimate_unit_price CHECK (unit_price >= 0),
  CONSTRAINT chk_estimate_vat CHECK (vat_rate BETWEEN 0 AND 1)
) ENGINE=InnoDB;

CREATE TABLE work_orders (
  id CHAR(36) PRIMARY KEY,
  approved_estimate_id CHAR(36) NOT NULL,
  mechanic_id CHAR(36) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'assigned',
  notes TEXT,
  assigned_by CHAR(36) NOT NULL,
  assigned_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  started_at DATETIME(3),
  ready_at DATETIME(3),
  closed_at DATETIME(3),
  closed_by CHAR(36),
  FOREIGN KEY (approved_estimate_id) REFERENCES estimates(id),
  FOREIGN KEY (mechanic_id) REFERENCES users(id),
  FOREIGN KEY (assigned_by) REFERENCES users(id),
  FOREIGN KEY (closed_by) REFERENCES users(id),
  UNIQUE KEY uq_work_estimate (approved_estimate_id),
  INDEX idx_work_mechanic_status (mechanic_id, status),
  CONSTRAINT chk_work_status CHECK (status IN ('assigned', 'in_progress', 'ready', 'closed'))
) ENGINE=InnoDB;

CREATE TABLE work_order_checks (
  id CHAR(36) PRIMARY KEY,
  work_order_id CHAR(36) NOT NULL,
  position_no SMALLINT UNSIGNED NOT NULL,
  label VARCHAR(255) NOT NULL,
  completed_by CHAR(36),
  completed_at DATETIME(3),
  FOREIGN KEY (work_order_id) REFERENCES work_orders(id),
  FOREIGN KEY (completed_by) REFERENCES users(id),
  UNIQUE KEY uq_work_check_position (work_order_id, position_no),
  CONSTRAINT chk_check_completion CHECK ((completed_by IS NULL) = (completed_at IS NULL))
) ENGINE=InnoDB;

CREATE TABLE maintenance_records (
  id CHAR(36) PRIMARY KEY,
  work_order_id CHAR(36) NOT NULL UNIQUE,
  summary TEXT NOT NULL,
  recorded_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (work_order_id) REFERENCES work_orders(id)
) ENGINE=InnoDB;

CREATE TABLE notifications (
  id CHAR(36) PRIMARY KEY,
  recipient_id CHAR(36) NOT NULL,
  event_key VARCHAR(120) NOT NULL UNIQUE,
  message VARCHAR(500) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  read_at DATETIME(3),
  FOREIGN KEY (recipient_id) REFERENCES users(id),
  INDEX idx_notifications_recipient (recipient_id, read_at, created_at)
) ENGINE=InnoDB;

CREATE TABLE ai_executions (
  id CHAR(36) PRIMARY KEY,
  agent_code CHAR(5) NOT NULL,
  user_id CHAR(36) NOT NULL,
  provider VARCHAR(40),
  model_name VARCHAR(100),
  status VARCHAR(20) NOT NULL,
  error_code VARCHAR(80),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  finished_at DATETIME(3),
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_ai_agent_time (agent_code, created_at),
  CONSTRAINT chk_ai_status CHECK (status IN ('started', 'completed', 'failed'))
) ENGINE=InnoDB;

CREATE TABLE integration_logs (
  id CHAR(36) PRIMARY KEY,
  provider VARCHAR(50) NOT NULL,
  operation VARCHAR(80) NOT NULL,
  user_id CHAR(36),
  status VARCHAR(20) NOT NULL,
  error_code VARCHAR(80),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_integration_time (provider, created_at),
  CONSTRAINT chk_integration_status CHECK (status IN ('completed', 'failed'))
) ENGINE=InnoDB;

CREATE TABLE workflow_executions (
  id CHAR(36) PRIMARY KEY,
  workflow_code CHAR(5) NOT NULL,
  event_key VARCHAR(120) NOT NULL,
  status VARCHAR(20) NOT NULL,
  error_code VARCHAR(80),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  finished_at DATETIME(3),
  UNIQUE KEY uq_workflow_event (workflow_code, event_key),
  CONSTRAINT chk_workflow_status CHECK (status IN ('started', 'completed', 'failed'))
) ENGINE=InnoDB;

CREATE TABLE privacy_requests (
  id CHAR(36) PRIMARY KEY,
  user_id CHAR(36) NOT NULL,
  kind VARCHAR(20) NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'received',
  requested_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  processed_at DATETIME(3),
  processed_by CHAR(36),
  resolution_note TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (processed_by) REFERENCES users(id),
  INDEX idx_privacy_status (status, requested_at),
  CONSTRAINT chk_privacy_kind CHECK (kind IN ('access', 'rectification', 'deletion')),
  CONSTRAINT chk_privacy_status CHECK (status IN ('received', 'verifying', 'resolved', 'rejected'))
) ENGINE=InnoDB;

CREATE TABLE audit_events (
  id CHAR(36) PRIMARY KEY,
  actor_id CHAR(36),
  action VARCHAR(100) NOT NULL,
  entity_type VARCHAR(60) NOT NULL,
  entity_id CHAR(36) NOT NULL,
  occurred_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  FOREIGN KEY (actor_id) REFERENCES users(id),
  INDEX idx_audit_entity (entity_type, entity_id, occurred_at),
  INDEX idx_audit_actor (actor_id, occurred_at)
) ENGINE=InnoDB;

INSERT INTO roles (code, name) VALUES
  ('propietario', 'Propietario'),
  ('mecanico', 'Mecánico'),
  ('administrador', 'Administrador');

INSERT INTO currencies (code, name) VALUES
  ('CRC', 'Colón costarricense'),
  ('USD', 'Dólar estadounidense');


-- Aplicar después de 001_initial.sql en MySQL 8.
-- Las reservas nuevas vencen a las 24 horas. Las citas confirmadas no vencen.
ALTER TABLE appointments
  ADD COLUMN expires_at DATETIME(3) NULL AFTER estimated_minutes,
  ADD INDEX idx_appointments_active_window (status, scheduled_at, expires_at);

-- Conserva el tiempo restante de propuestas previas si la migración se aplica
-- sobre una instalación que ya contiene solicitudes.
UPDATE appointments
SET expires_at = DATE_ADD(created_at, INTERVAL 24 HOUR)
WHERE status = 'proposed' AND expires_at IS NULL;


-- Aplicar después de 002_appointment_holds.sql.
-- Clasifica partidas para desglosar repuestos, mano de obra y servicios.
ALTER TABLE service_catalog
  ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT 'servicio' AFTER name,
  ADD CONSTRAINT chk_service_category CHECK (category IN ('servicio','repuesto','mano_obra'));

ALTER TABLE estimate_lines
  ADD COLUMN category VARCHAR(20) NOT NULL DEFAULT 'servicio' AFTER description,
  ADD CONSTRAINT chk_estimate_line_category CHECK (category IN ('servicio','repuesto','mano_obra'));

ALTER TABLE estimates
  ADD COLUMN owner_note TEXT NULL AFTER decided_at;


-- Aplicar después de 003_estimate_details.sql.
-- Datos declarados para elegir posteriormente el manual correcto.
ALTER TABLE vehicles
  ADD COLUMN market VARCHAR(80) NULL AFTER vin,
  ADD COLUMN trim_name VARCHAR(120) NULL AFTER market;


SHOW TABLES;
SELECT code, name FROM roles;
SELECT code, name FROM currencies;
