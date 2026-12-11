-- Replace visible QA fixtures with a useful starter catalog for a general workshop.
-- Keep the QA rows for traceability, but make them unavailable to customers.
-- Durations are starter estimates and must be adjusted to the actual workshop workflow.
UPDATE service_catalog
SET is_active = FALSE
WHERE is_active = TRUE
  AND (code LIKE 'QA%' OR name LIKE 'QA %');

INSERT INTO service_catalog (id, code, name, category, description, estimated_minutes, is_active) VALUES
('0bf56834-3fd8-4b77-86df-d89db76bb8b7','MANT-PREVENTIVO','Mantenimiento preventivo','servicio','Inspección general y mantenimiento preventivo. Duración inicial estimada; el taller debe confirmarla.',60,TRUE),
('2f974139-018d-4fd9-b234-d72a4c452f84','CAMBIO-ACEITE','Cambio de aceite y filtro','servicio','Cambio de aceite y filtro según las especificaciones del vehículo. Duración inicial estimada.',60,TRUE),
('32047faa-7525-49bf-a913-9718982c6d97','DIAGNOSTICO-GENERAL','Diagnóstico general','servicio','Revisión inicial para identificar síntomas y recomendar el siguiente paso. Duración inicial estimada.',60,TRUE),
('4e60bc50-bdc5-475c-9ed3-e59c526dbe16','REVISION-FRENOS','Revisión y servicio de frenos','servicio','Inspección del sistema de frenos; el alcance se confirma tras la revisión. Duración inicial estimada.',90,TRUE),
('52156709-351b-4703-8fc2-8c2c9d71c83b','ALINEACION-BALANCEO','Alineación y balanceo','servicio','Revisión de ruedas y ajuste según las condiciones del vehículo. Duración inicial estimada.',60,TRUE),
('6dc4865f-8112-4a83-94be-82f3d7203ee5','SUSPENSION-DIRECCION','Revisión de suspensión y dirección','servicio','Inspección de componentes de suspensión y dirección. Duración inicial estimada.',90,TRUE),
('7c40dc2f-9cee-4bbb-b16d-a199b4273ab8','BATERIA-ELECTRICO','Revisión eléctrica y batería','servicio','Comprobación inicial de batería, carga y componentes eléctricos. Duración inicial estimada.',60,TRUE),
('8e0da8a3-5aab-49b1-bd90-71e477e6d02f','REFRIGERACION-MOTOR','Revisión del sistema de refrigeración','servicio','Inspección del sistema de refrigeración del motor. Duración inicial estimada.',90,TRUE),
('9cb838a6-8715-4c23-b604-a8117f337005','AIRE-ACONDICIONADO','Diagnóstico de aire acondicionado','servicio','Revisión inicial del sistema de aire acondicionado; reparaciones se cotizan aparte.',90,TRUE),
('aebdebc3-4bc9-48a8-bfec-9d53bb2a885f','REVISION-TRANSMISION','Revisión de transmisión','servicio','Inspección inicial de transmisión; el alcance se define según el diagnóstico.',120,TRUE),
('ba527cdd-4c6c-477a-8bdd-324bedb9ac25','INSPECCION-PRECOMPRA','Inspección precompra','servicio','Revisión general previa a la compra. No sustituye una inspección oficial.',90,TRUE)
ON DUPLICATE KEY UPDATE
  name=VALUES(name), category=VALUES(category), description=VALUES(description),
  estimated_minutes=VALUES(estimated_minutes), is_active=TRUE;
