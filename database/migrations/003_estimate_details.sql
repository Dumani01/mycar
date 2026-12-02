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
