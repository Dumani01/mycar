-- Ejecutar solo en una base de pruebas recién migrada.
INSERT INTO users (id, email, password_hash, full_name) VALUES
  ('00000000-0000-0000-0000-000000000001', 'owner1@example.test', 'not-a-real-password-hash', 'Propietario Uno'),
  ('00000000-0000-0000-0000-000000000002', 'owner2@example.test', 'not-a-real-password-hash', 'Propietario Dos'),
  ('00000000-0000-0000-0000-000000000003', 'admin@example.test', 'not-a-real-password-hash', 'Administrador'),
  ('00000000-0000-0000-0000-000000000004', 'mechanic@example.test', 'not-a-real-password-hash', 'Mecánico');

INSERT INTO user_roles (user_id, role_code) VALUES
  ('00000000-0000-0000-0000-000000000001', 'propietario'),
  ('00000000-0000-0000-0000-000000000002', 'propietario'),
  ('00000000-0000-0000-0000-000000000003', 'administrador'),
  ('00000000-0000-0000-0000-000000000004', 'mecanico');

INSERT INTO vehicles (id, owner_id, make, model, model_year, plate) VALUES
  ('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Toyota', 'Corolla', 2022, 'TEST-01');

INSERT INTO service_catalog (id, code, name, estimated_minutes) VALUES
  ('20000000-0000-0000-0000-000000000001', 'oil-change', 'Cambio de aceite', 60);

INSERT INTO service_prices (service_id, currency_code, unit_price) VALUES
  ('20000000-0000-0000-0000-000000000001', 'CRC', 1000.00),
  ('20000000-0000-0000-0000-000000000001', 'USD', 2.00);

INSERT INTO service_requests (id, requester_id, vehicle_id, requested_service_id, subject, description) VALUES
  ('30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'Cambio de aceite', 'Revisión de prueba');

INSERT INTO estimates (id, request_id, version_no, currency_code, status, created_by, decided_by, decided_at) VALUES
  ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', 1, 'CRC', 'approved', '00000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', UTC_TIMESTAMP(3));

INSERT INTO estimate_lines (id, estimate_id, service_id, position_no, description, quantity, unit_price) VALUES
  ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 1, 'Cambio de aceite', 2, 1000.00);

INSERT INTO work_orders (id, approved_estimate_id, mechanic_id, assigned_by) VALUES
  ('60000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000003');

SELECT e.currency_code,
       SUM(l.quantity * l.unit_price) AS subtotal,
       SUM(ROUND(l.quantity * l.unit_price * l.vat_rate, 2)) AS iva,
       SUM(l.quantity * l.unit_price + ROUND(l.quantity * l.unit_price * l.vat_rate, 2)) AS total
FROM estimates e JOIN estimate_lines l ON l.estimate_id = e.id
WHERE e.id = '40000000-0000-0000-0000-000000000001'
GROUP BY e.currency_code;
