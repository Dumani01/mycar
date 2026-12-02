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
