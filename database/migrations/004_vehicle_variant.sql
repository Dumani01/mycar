-- Aplicar después de 003_estimate_details.sql.
-- Datos declarados para elegir posteriormente el manual correcto.
ALTER TABLE vehicles
  ADD COLUMN market VARCHAR(80) NULL AFTER vin,
  ADD COLUMN trim_name VARCHAR(120) NULL AFTER market;
