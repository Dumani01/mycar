-- A preventive due point is an explicit workshop decision backed by a source.
-- No generic mileage interval is inferred from vehicle make or model.
CREATE TABLE IF NOT EXISTS mycar.preventive_plans (
  id varchar(36) PRIMARY KEY,
  vehicle_id varchar(36) NOT NULL REFERENCES mycar.vehicles(id),
  service_label varchar(160) NOT NULL,
  model_year integer NOT NULL,
  market varchar(80) NOT NULL,
  trim_name varchar(120) NOT NULL,
  due_km bigint,
  due_on timestamp(3) without time zone,
  source_url varchar(1024) NOT NULL,
  approved_by varchar(36) NOT NULL REFERENCES mycar.users(id),
  approved_at timestamp(3) without time zone NOT NULL,
  is_active smallint NOT NULL DEFAULT 1,
  created_at timestamp(3) without time zone NOT NULL DEFAULT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'),
  CONSTRAINT chk_preventive_due CHECK (due_km IS NOT NULL OR due_on IS NOT NULL),
  CONSTRAINT chk_preventive_km CHECK (due_km IS NULL OR due_km BETWEEN 0 AND 4294967295),
  CONSTRAINT chk_preventive_source CHECK (source_url LIKE 'https://%' AND length(trim(source_url)) >= 12),
  CONSTRAINT chk_preventive_active CHECK (is_active IN (0,1)),
  CONSTRAINT chk_preventive_label CHECK (length(trim(service_label)) BETWEEN 3 AND 160)
);
CREATE INDEX IF NOT EXISTS preventive_plans_due ON mycar.preventive_plans(is_active,approved_at,id);
ALTER TABLE mycar.preventive_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS preventive_admin ON mycar.preventive_plans;
CREATE POLICY preventive_admin ON mycar.preventive_plans FOR ALL TO mycar_backend
  USING (mycar_security.has_role('administrador'))
  WITH CHECK (mycar_security.has_role('administrador'));
REVOKE ALL ON mycar.preventive_plans FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON mycar.preventive_plans TO mycar_backend;
