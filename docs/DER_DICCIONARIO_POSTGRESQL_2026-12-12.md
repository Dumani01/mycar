# MyCar — diccionario técnico del esquema PostgreSQL

**Corte:** 12 de diciembre de 2026 · **Esquema consultado:** `mycar` en Supabase PostgreSQL.

Esta referencia describe el esquema activo consultado en modo de solo lectura: no se seleccionaron filas de cuentas, vehículos, contactos, anuncios ni historiales. Los usos de cada tabla complementan el detalle semántico histórico de [DER_DICCIONARIO.md](DER_DICCIONARIO.md).

## Resumen verificado

| Elemento | Resultado |
| --- | ---: |
| Tablas | 36 |
| Columnas | 310 |
| Claves primarias | 36 |
| Claves foráneas | 62 |
| Restricciones CHECK | 83 |
| Índices únicos adicionales | 32 |
| Tablas con RLS habilitada | 36/36 |

La migración PostgreSQL y el diagrama [MyCar-ER.drawio](diagrams/MyCar-ER.drawio) contienen las 36 entidades. Esta hoja documenta tipos, nulabilidad, valores por defecto, claves y restricciones del esquema activo; el modelo no implica que integraciones externas estén disponibles en producción.

## Entidades y columnas

Clave: **PK** primaria, **FK** foránea; unicidad y validaciones aparecen en las restricciones de cada tabla.

### `ai_executions`

_Ejecuciones del asistente y control agregado de uso._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `agent_code` | `character varying(5)` | No | — | — |
| `user_id` | `character varying(36)` | No | — | FK |
| `provider` | `character varying(40)` | Sí | — | — |
| `model_name` | `character varying(100)` | Sí | — | — |
| `status` | `character varying(20)` | No | — | — |
| `error_code` | `character varying(80)` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `finished_at` | `timestamp(3) without time zone` | Sí | — | — |

**Restricciones:**
- `chk_ai_status` (CHECK): `CHECK (status::text = ANY (ARRAY['started'::character varying, 'completed'::character varying, 'failed'::character varying]::text[]))`
- `ai_executions_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `ai_executions_pkey` (PK): `PRIMARY KEY (id)`

### `appointment_changes`

_Peticiones del propietario para cancelar o reprogramar una cita._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `request_id` | `character varying(36)` | No | — | FK |
| `base_appointment_id` | `character varying(36)` | No | — | FK |
| `requested_by` | `character varying(36)` | No | — | FK |
| `kind` | `character varying(12)` | No | — | — |
| `scheduled_at` | `timestamp(3) without time zone` | Sí | — | — |
| `reason` | `character varying(1500)` | No | — | — |
| `status` | `character varying(12)` | No | 'pending'::character varying | — |
| `decision_note` | `character varying(2000)` | Sí | — | — |
| `decided_by` | `character varying(36)` | Sí | — | FK |
| `decided_at` | `timestamp(3) without time zone` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `pending_request_id` | `character varying(36)` | Sí |  CASE     WHEN ((status)::text = 'pending'::text) THEN request_id     ELSE NULL::character varying END | — |

**Restricciones:**
- `chk_appointment_change_decision` (CHECK): `CHECK (status::text = 'pending'::text AND decided_by IS NULL AND decided_at IS NULL AND decision_note IS NULL OR (status::text = ANY (ARRAY['approved'::character varying, 'rejected'::character varying]::text[])) AND decided_by IS NOT NULL AND decided_at IS NOT NULL)`
- `chk_appointment_change_kind` (CHECK): `CHECK (kind::text = 'cancel'::text AND scheduled_at IS NULL OR kind::text = 'reschedule'::text AND scheduled_at IS NOT NULL)`
- `chk_appointment_change_reason` (CHECK): `CHECK (char_length(TRIM(BOTH FROM reason)) >= 5 AND char_length(TRIM(BOTH FROM reason)) <= 1500)`
- `appointment_changes_ibfk_1` (FK): `FOREIGN KEY (request_id) REFERENCES mycar.service_requests(id) DEFERRABLE`
- `appointment_changes_ibfk_2` (FK): `FOREIGN KEY (base_appointment_id) REFERENCES mycar.appointments(id) DEFERRABLE`
- `appointment_changes_ibfk_3` (FK): `FOREIGN KEY (requested_by) REFERENCES mycar.users(id) DEFERRABLE`
- `appointment_changes_ibfk_4` (FK): `FOREIGN KEY (decided_by) REFERENCES mycar.users(id) DEFERRABLE`
- `appointment_changes_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `appointment_changes_uq_appointment_change_pending`: `CREATE UNIQUE INDEX appointment_changes_uq_appointment_change_pending ON mycar.appointment_changes USING btree (pending_request_id)`

### `appointments`

_Versiones de las citas y decisiones del taller._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `request_id` | `character varying(36)` | No | — | FK |
| `version_no` | `integer` | No | — | — |
| `scheduled_at` | `timestamp(3) without time zone` | No | — | — |
| `estimated_minutes` | `integer` | Sí | — | — |
| `expires_at` | `timestamp(3) without time zone` | Sí | — | — |
| `status` | `character varying(20)` | No | — | — |
| `decided_by` | `character varying(36)` | Sí | — | FK |
| `decided_at` | `timestamp(3) without time zone` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `appointments_estimated_minutes_check` (CHECK): `CHECK (estimated_minutes >= 0 AND estimated_minutes <= 65535)`
- `appointments_version_no_check` (CHECK): `CHECK (version_no >= 0 AND version_no <= 65535)`
- `chk_appointment_duration` (CHECK): `CHECK (estimated_minutes IS NULL OR estimated_minutes > 0)`
- `chk_appointment_status` (CHECK): `CHECK (status::text = ANY (ARRAY['proposed'::character varying, 'confirmed'::character varying, 'cancelled'::character varying, 'superseded'::character varying]::text[]))`
- `appointments_ibfk_1` (FK): `FOREIGN KEY (request_id) REFERENCES mycar.service_requests(id) DEFERRABLE`
- `appointments_ibfk_2` (FK): `FOREIGN KEY (decided_by) REFERENCES mycar.users(id) DEFERRABLE`
- `appointments_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `appointments_uq_appointment_version`: `CREATE UNIQUE INDEX appointments_uq_appointment_version ON mycar.appointments USING btree (request_id, version_no)`

### `audit_events`

_Eventos de auditoría con actor y entidad afectada._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `actor_id` | `character varying(36)` | Sí | — | FK |
| `action` | `character varying(100)` | No | — | — |
| `entity_type` | `character varying(60)` | No | — | — |
| `entity_id` | `character varying(36)` | No | — | — |
| `occurred_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `audit_events_ibfk_1` (FK): `FOREIGN KEY (actor_id) REFERENCES mycar.users(id) DEFERRABLE`
- `audit_events_pkey` (PK): `PRIMARY KEY (id)`

### `auth_sessions`

_Sesiones revocables asociadas a la autenticación._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `user_id` | `character varying(36)` | No | — | FK |
| `expires_at` | `timestamp(3) without time zone` | No | — | — |
| `revoked_at` | `timestamp(3) without time zone` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_auth_session_expiry` (CHECK): `CHECK (expires_at > created_at)`
- `chk_auth_session_revocation` (CHECK): `CHECK (revoked_at IS NULL OR revoked_at >= created_at)`
- `auth_sessions_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `auth_sessions_pkey` (PK): `PRIMARY KEY (id)`

### `bug_reports`

_Reportes de errores y su revisión administrativa._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `reporter_id` | `character varying(36)` | No | — | FK |
| `client_key` | `character varying(36)` | No | — | — |
| `title` | `character varying(120)` | No | — | — |
| `description` | `text` | No | — | — |
| `category` | `character varying(20)` | No | — | — |
| `status` | `character varying(20)` | No | 'recibido'::character varying | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `updated_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_report_category` (CHECK): `CHECK (category::text = ANY (ARRAY['visual'::character varying, 'funcional'::character varying, 'seguridad'::character varying, 'otro'::character varying]::text[]))`
- `chk_report_length` (CHECK): `CHECK (char_length(title::text) >= 5 AND char_length(title::text) <= 120 AND char_length(description) >= 20 AND char_length(description) <= 4000)`
- `chk_report_status` (CHECK): `CHECK (status::text = ANY (ARRAY['recibido'::character varying, 'en_revision'::character varying, 'resuelto'::character varying]::text[]))`
- `bug_reports_ibfk_1` (FK): `FOREIGN KEY (reporter_id) REFERENCES mycar.users(id) DEFERRABLE`
- `bug_reports_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `bug_reports_uq_report_retry`: `CREATE UNIQUE INDEX bug_reports_uq_report_retry ON mycar.bug_reports USING btree (reporter_id, client_key)`

### `consents`

_Aceptaciones y revocaciones de políticas por usuario._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `user_id` | `character varying(36)` | No | — | FK |
| `policy_version_id` | `character varying(36)` | No | — | FK |
| `accepted_at` | `timestamp(3) without time zone` | No | — | — |
| `revoked_at` | `timestamp(3) without time zone` | Sí | — | — |

**Restricciones:**
- `chk_consent_dates` (CHECK): `CHECK (revoked_at IS NULL OR revoked_at >= accepted_at)`
- `consents_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `consents_ibfk_2` (FK): `FOREIGN KEY (policy_version_id) REFERENCES mycar.policy_versions(id) DEFERRABLE`
- `consents_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `consents_uq_consent`: `CREATE UNIQUE INDEX consents_uq_consent ON mycar.consents USING btree (user_id, policy_version_id)`

### `crm_activities`

_Notas y tareas de seguimiento de contactos del CRM._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `contact_id` | `character varying(36)` | No | — | FK |
| `kind` | `character varying(10)` | No | — | — |
| `title` | `character varying(160)` | No | — | — |
| `body` | `text` | Sí | — | — |
| `due_at` | `timestamp(3) without time zone` | Sí | — | — |
| `completed_at` | `timestamp(3) without time zone` | Sí | — | — |
| `completed_by` | `character varying(36)` | Sí | — | FK |
| `created_by` | `character varying(36)` | No | — | FK |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_crm_completion` (CHECK): `CHECK ((completed_at IS NULL) = (completed_by IS NULL))`
- `chk_crm_due` (CHECK): `CHECK (kind::text = 'nota'::text AND due_at IS NULL AND completed_at IS NULL AND completed_by IS NULL OR kind::text = 'tarea'::text AND due_at IS NOT NULL)`
- `chk_crm_kind` (CHECK): `CHECK (kind::text = ANY (ARRAY['nota'::character varying, 'tarea'::character varying]::text[]))`
- `crm_activities_ibfk_1` (FK): `FOREIGN KEY (contact_id) REFERENCES mycar.crm_contacts(id) DEFERRABLE`
- `crm_activities_ibfk_2` (FK): `FOREIGN KEY (completed_by) REFERENCES mycar.users(id) DEFERRABLE`
- `crm_activities_ibfk_3` (FK): `FOREIGN KEY (created_by) REFERENCES mycar.users(id) DEFERRABLE`
- `crm_activities_pkey` (PK): `PRIMARY KEY (id)`

### `crm_contacts`

_Contactos y prospectos del taller._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `user_id` | `character varying(36)` | Sí | — | FK |
| `full_name` | `character varying(160)` | Sí | — | — |
| `email` | `character varying(254)` | Sí | — | — |
| `phone` | `character varying(32)` | Sí | — | — |
| `stage` | `character varying(20)` | No | 'nuevo'::character varying | — |
| `created_by` | `character varying(36)` | Sí | — | FK |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `updated_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_crm_identity` (CHECK): `CHECK (user_id IS NOT NULL AND full_name IS NULL AND email IS NULL AND phone IS NULL OR user_id IS NULL AND full_name IS NOT NULL AND char_length(TRIM(BOTH FROM full_name)) > 0)`
- `chk_crm_stage` (CHECK): `CHECK (stage::text = ANY (ARRAY['nuevo'::character varying, 'seguimiento'::character varying, 'habitual'::character varying, 'inactivo'::character varying]::text[]))`
- `crm_contacts_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `crm_contacts_ibfk_2` (FK): `FOREIGN KEY (created_by) REFERENCES mycar.users(id) DEFERRABLE`
- `crm_contacts_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `crm_contacts_email`: `CREATE UNIQUE INDEX crm_contacts_email ON mycar.crm_contacts USING btree (email)`
- `crm_contacts_email_fold_unique`: `CREATE UNIQUE INDEX crm_contacts_email_fold_unique ON mycar.crm_contacts USING btree (mycar.fold_text((email)::text))`
- `crm_contacts_user_id`: `CREATE UNIQUE INDEX crm_contacts_user_id ON mycar.crm_contacts USING btree (user_id)`

### `currencies`

_Monedas soportadas._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `code` | `character varying(3)` | No | — | PK |
| `name` | `character varying(40)` | No | — | — |

**Restricciones:**
- `currencies_pkey` (PK): `PRIMARY KEY (code)`

### `estimate_lines`

_Partidas históricas de una versión de presupuesto._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `estimate_id` | `character varying(36)` | No | — | FK |
| `service_id` | `character varying(36)` | Sí | — | FK |
| `position_no` | `integer` | No | — | — |
| `description` | `character varying(255)` | No | — | — |
| `category` | `character varying(20)` | No | 'servicio'::character varying | — |
| `quantity` | `numeric(10,2)` | No | — | — |
| `unit_price` | `numeric(14,2)` | No | — | — |
| `vat_rate` | `numeric(5,4)` | No | 0.1300 | — |

**Restricciones:**
- `chk_estimate_line_category` (CHECK): `CHECK (category::text = ANY (ARRAY['servicio'::character varying, 'repuesto'::character varying, 'mano_obra'::character varying]::text[]))`
- `chk_estimate_quantity` (CHECK): `CHECK (quantity > 0::numeric)`
- `chk_estimate_unit_price` (CHECK): `CHECK (unit_price >= 0::numeric)`
- `chk_estimate_vat` (CHECK): `CHECK (vat_rate >= 0::numeric AND vat_rate <= 1::numeric)`
- `estimate_lines_position_no_check` (CHECK): `CHECK (position_no >= 0 AND position_no <= 65535)`
- `estimate_lines_ibfk_1` (FK): `FOREIGN KEY (estimate_id) REFERENCES mycar.estimates(id) DEFERRABLE`
- `estimate_lines_ibfk_2` (FK): `FOREIGN KEY (service_id) REFERENCES mycar.service_catalog(id) DEFERRABLE`
- `estimate_lines_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `estimate_lines_uq_estimate_line_position`: `CREATE UNIQUE INDEX estimate_lines_uq_estimate_line_position ON mycar.estimate_lines USING btree (estimate_id, position_no)`

### `estimates`

_Presupuestos versionados de una solicitud._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `request_id` | `character varying(36)` | No | — | FK |
| `version_no` | `integer` | No | — | — |
| `currency_code` | `character varying(3)` | No | — | FK |
| `status` | `character varying(20)` | No | 'draft'::character varying | — |
| `created_by` | `character varying(36)` | No | — | FK |
| `sent_at` | `timestamp(3) without time zone` | Sí | — | — |
| `decided_by` | `character varying(36)` | Sí | — | FK |
| `decided_at` | `timestamp(3) without time zone` | Sí | — | — |
| `owner_note` | `text` | Sí | — | — |
| `valid_until` | `timestamp(3) without time zone` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_estimate_status` (CHECK): `CHECK (status::text = ANY (ARRAY['draft'::character varying, 'sent'::character varying, 'approved'::character varying, 'rejected'::character varying, 'superseded'::character varying]::text[]))`
- `estimates_version_no_check` (CHECK): `CHECK (version_no >= 0 AND version_no <= 65535)`
- `estimates_ibfk_1` (FK): `FOREIGN KEY (request_id) REFERENCES mycar.service_requests(id) DEFERRABLE`
- `estimates_ibfk_2` (FK): `FOREIGN KEY (currency_code) REFERENCES mycar.currencies(code) DEFERRABLE`
- `estimates_ibfk_3` (FK): `FOREIGN KEY (created_by) REFERENCES mycar.users(id) DEFERRABLE`
- `estimates_ibfk_4` (FK): `FOREIGN KEY (decided_by) REFERENCES mycar.users(id) DEFERRABLE`
- `estimates_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `estimates_uq_estimate_request`: `CREATE UNIQUE INDEX estimates_uq_estimate_request ON mycar.estimates USING btree (id, request_id)`
- `estimates_uq_estimate_version`: `CREATE UNIQUE INDEX estimates_uq_estimate_version ON mycar.estimates USING btree (request_id, version_no)`

### `integration_logs`

_Resultado de llamadas a servicios externos._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `provider` | `character varying(50)` | No | — | — |
| `operation` | `character varying(80)` | No | — | — |
| `user_id` | `character varying(36)` | Sí | — | FK |
| `status` | `character varying(20)` | No | — | — |
| `error_code` | `character varying(80)` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_integration_status` (CHECK): `CHECK (status::text = ANY (ARRAY['completed'::character varying, 'failed'::character varying]::text[]))`
- `integration_logs_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `integration_logs_pkey` (PK): `PRIMARY KEY (id)`

### `maintenance_records`

_Resumen de mantenimiento generado al cerrar una orden._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `work_order_id` | `character varying(36)` | No | — | FK |
| `summary` | `text` | No | — | — |
| `recorded_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `maintenance_records_ibfk_1` (FK): `FOREIGN KEY (work_order_id) REFERENCES mycar.work_orders(id) DEFERRABLE`
- `maintenance_records_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `maintenance_records_work_order_id`: `CREATE UNIQUE INDEX maintenance_records_work_order_id ON mycar.maintenance_records USING btree (work_order_id)`

### `marketplace_listings`

_Anuncios de vehículos publicados por sus vendedores._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `seller_id` | `character varying(36)` | No | — | FK |
| `vehicle_id` | `character varying(36)` | No | — | FK |
| `client_key` | `character varying(36)` | No | — | — |
| `input_sha256` | `character varying(64)` | No | — | — |
| `revision_no` | `bigint` | No | 1 | — |
| `status` | `character varying(12)` | No | 'draft'::character varying | — |
| `title` | `character varying(120)` | No | — | — |
| `description` | `text` | No | — | — |
| `price` | `numeric(14,2)` | No | — | — |
| `currency_code` | `character varying(3)` | No | — | FK |
| `location_label` | `character varying(120)` | No | — | — |
| `contact_kind` | `character varying(10)` | No | — | — |
| `contact_value` | `character varying(254)` | No | — | — |
| `make` | `character varying(80)` | No | — | — |
| `model` | `character varying(80)` | No | — | — |
| `model_year` | `integer` | No | — | — |
| `mileage_km` | `bigint` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | — | — |
| `updated_at` | `timestamp(3) without time zone` | No | — | — |
| `published_at` | `timestamp(3) without time zone` | Sí | — | — |
| `privacy_ack_at` | `timestamp(3) without time zone` | Sí | — | — |

**Restricciones:**
- `chk_market_contact` (CHECK): `CHECK (contact_kind::text = ANY (ARRAY['phone'::character varying, 'email'::character varying]::text[]))`
- `chk_market_price` (CHECK): `CHECK (price > 0::numeric AND price <= 999999999999.99)`
- `chk_market_public` (CHECK): `CHECK (status::text <> 'published'::text OR published_at IS NOT NULL AND privacy_ack_at IS NOT NULL)`
- `chk_market_revision` (CHECK): `CHECK (revision_no > 0)`
- `chk_market_status` (CHECK): `CHECK (status::text = ANY (ARRAY['draft'::character varying, 'published'::character varying, 'paused'::character varying, 'sold'::character varying, 'withdrawn'::character varying]::text[]))`
- `chk_market_year` (CHECK): `CHECK (model_year >= 1886 AND model_year <= 2100)`
- `marketplace_listings_mileage_km_check` (CHECK): `CHECK (mileage_km >= 0 AND mileage_km <= '4294967295'::bigint)`
- `marketplace_listings_model_year_check` (CHECK): `CHECK (model_year >= 0 AND model_year <= 65535)`
- `marketplace_listings_revision_no_check` (CHECK): `CHECK (revision_no >= 0 AND revision_no <= '4294967295'::bigint)`
- `marketplace_listings_ibfk_1` (FK): `FOREIGN KEY (seller_id) REFERENCES mycar.users(id) DEFERRABLE`
- `marketplace_listings_ibfk_2` (FK): `FOREIGN KEY (vehicle_id) REFERENCES mycar.vehicles(id) DEFERRABLE`
- `marketplace_listings_ibfk_3` (FK): `FOREIGN KEY (currency_code) REFERENCES mycar.currencies(code) DEFERRABLE`
- `marketplace_listings_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `marketplace_listings_uq_marketplace_client`: `CREATE UNIQUE INDEX marketplace_listings_uq_marketplace_client ON mycar.marketplace_listings USING btree (seller_id, client_key)`
- `marketplace_listings_vehicle_id`: `CREATE UNIQUE INDEX marketplace_listings_vehicle_id ON mycar.marketplace_listings USING btree (vehicle_id)`

### `marketplace_photos`

_Fotografías almacenadas para un anuncio del marketplace._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `listing_id` | `character varying(36)` | No | — | FK |
| `position_no` | `smallint` | No | — | — |
| `image_data` | `bytea` | No | — | — |
| `content_sha256` | `character varying(64)` | No | — | — |
| `width_px` | `integer` | No | — | — |
| `height_px` | `integer` | No | — | — |
| `created_at` | `timestamp(3) without time zone` | No | — | — |

**Restricciones:**
- `chk_market_photo_position` (CHECK): `CHECK (position_no >= 1 AND position_no <= 6)`
- `chk_market_photo_size` (CHECK): `CHECK (length(image_data) >= 1 AND length(image_data) <= 3000000 AND width_px >= 1 AND width_px <= 1600 AND height_px >= 1 AND height_px <= 1200)`
- `marketplace_photos_height_px_check` (CHECK): `CHECK (height_px >= 0 AND height_px <= 65535)`
- `marketplace_photos_position_no_check` (CHECK): `CHECK (position_no >= 0 AND position_no <= 255)`
- `marketplace_photos_width_px_check` (CHECK): `CHECK (width_px >= 0 AND width_px <= 65535)`
- `marketplace_photos_ibfk_1` (FK): `FOREIGN KEY (listing_id) REFERENCES mycar.marketplace_listings(id) DEFERRABLE`
- `marketplace_photos_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `marketplace_photos_uq_market_photo_position`: `CREATE UNIQUE INDEX marketplace_photos_uq_market_photo_position ON mycar.marketplace_photos USING btree (listing_id, position_no)`

### `mileage_readings`

_Lecturas fechadas de kilometraje de un vehículo._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `vehicle_id` | `character varying(36)` | No | — | FK |
| `value_km` | `bigint` | No | — | — |
| `source` | `character varying(20)` | No | 'declared'::character varying | — |
| `recorded_by` | `character varying(36)` | No | — | FK |
| `recorded_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_mileage_source` (CHECK): `CHECK (source::text = ANY (ARRAY['declared'::character varying, 'obd_verified'::character varying]::text[]))`
- `mileage_readings_value_km_check` (CHECK): `CHECK (value_km >= 0 AND value_km <= '4294967295'::bigint)`
- `mileage_readings_ibfk_1` (FK): `FOREIGN KEY (vehicle_id) REFERENCES mycar.vehicles(id) DEFERRABLE`
- `mileage_readings_ibfk_2` (FK): `FOREIGN KEY (recorded_by) REFERENCES mycar.users(id) DEFERRABLE`
- `mileage_readings_pkey` (PK): `PRIMARY KEY (id)`

### `notifications`

_Avisos internos destinados a usuarios._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `recipient_id` | `character varying(36)` | No | — | FK |
| `event_key` | `character varying(120)` | No | — | — |
| `message` | `character varying(500)` | No | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `read_at` | `timestamp(3) without time zone` | Sí | — | — |

**Restricciones:**
- `notifications_ibfk_1` (FK): `FOREIGN KEY (recipient_id) REFERENCES mycar.users(id) DEFERRABLE`
- `notifications_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `notifications_event_key`: `CREATE UNIQUE INDEX notifications_event_key ON mycar.notifications USING btree (event_key)`

### `password_reset_tokens`

_Tokens de recuperación almacenados como hash._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `user_id` | `character varying(36)` | No | — | FK |
| `token_hash` | `character varying(64)` | No | — | — |
| `expires_at` | `timestamp(3) without time zone` | No | — | — |
| `used_at` | `timestamp(3) without time zone` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `password_reset_tokens_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `password_reset_tokens_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `password_reset_tokens_token_hash`: `CREATE UNIQUE INDEX password_reset_tokens_token_hash ON mycar.password_reset_tokens USING btree (token_hash)`

### `policy_versions`

_Versiones del texto y la política de privacidad/términos._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `kind` | `character varying(20)` | No | — | — |
| `version_label` | `character varying(30)` | No | — | — |
| `content_sha256` | `character varying(64)` | No | — | — |
| `effective_at` | `timestamp(3) without time zone` | No | — | — |

**Restricciones:**
- `chk_policy_kind` (CHECK): `CHECK (kind::text = ANY (ARRAY['privacy'::character varying, 'terms'::character varying]::text[]))`
- `policy_versions_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `policy_versions_uq_policy_version`: `CREATE UNIQUE INDEX policy_versions_uq_policy_version ON mycar.policy_versions USING btree (kind, version_label)`

### `privacy_requests`

_Solicitudes de acceso, rectificación o baja y su revisión._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `user_id` | `character varying(36)` | No | — | FK |
| `kind` | `character varying(20)` | No | — | — |
| `status` | `character varying(20)` | No | 'received'::character varying | — |
| `requested_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `processed_at` | `timestamp(3) without time zone` | Sí | — | — |
| `processed_by` | `character varying(36)` | Sí | — | FK |
| `resolution_note` | `text` | Sí | — | — |
| `client_key` | `character varying(36)` | Sí | — | — |
| `request_note` | `text` | Sí | — | — |
| `updated_at` | `timestamp(3) without time zone` | Sí | — | — |

**Restricciones:**
- `chk_privacy_kind` (CHECK): `CHECK (kind::text = ANY (ARRAY['access'::character varying, 'rectification'::character varying, 'deletion'::character varying]::text[]))`
- `chk_privacy_request_note` (CHECK): `CHECK (request_note IS NULL OR char_length(request_note) >= 10 AND char_length(request_note) <= 2000)`
- `chk_privacy_status` (CHECK): `CHECK (status::text = ANY (ARRAY['received'::character varying, 'verifying'::character varying, 'resolved'::character varying, 'rejected'::character varying]::text[]))`
- `privacy_requests_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `privacy_requests_ibfk_2` (FK): `FOREIGN KEY (processed_by) REFERENCES mycar.users(id) DEFERRABLE`
- `privacy_requests_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `privacy_requests_uq_privacy_client`: `CREATE UNIQUE INDEX privacy_requests_uq_privacy_client ON mycar.privacy_requests USING btree (user_id, client_key)`

### `rag_chunks`

_Fragmentos de documentos recuperables por el asistente._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `document_id` | `character varying(36)` | No | — | FK |
| `ordinal` | `bigint` | No | — | — |
| `section_title` | `character varying(160)` | No | — | — |
| `page_start` | `integer` | No | — | — |
| `page_end` | `integer` | No | — | — |
| `content` | `text` | No | — | — |
| `content_sha256` | `character varying(64)` | No | — | — |

**Restricciones:**
- `chk_rag_chunk_text` (CHECK): `CHECK (char_length(content) >= 1 AND char_length(content) <= 1600)`
- `chk_rag_pages` (CHECK): `CHECK (page_start > 0 AND page_end >= page_start)`
- `rag_chunks_ordinal_check` (CHECK): `CHECK (ordinal >= 0 AND ordinal <= '4294967295'::bigint)`
- `rag_chunks_page_end_check` (CHECK): `CHECK (page_end >= 0 AND page_end <= 65535)`
- `rag_chunks_page_start_check` (CHECK): `CHECK (page_start >= 0 AND page_start <= 65535)`
- `rag_chunks_ibfk_1` (FK): `FOREIGN KEY (document_id) REFERENCES mycar.rag_documents(id) DEFERRABLE`
- `rag_chunks_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `rag_chunks_uq_rag_chunk`: `CREATE UNIQUE INDEX rag_chunks_uq_rag_chunk ON mycar.rag_chunks USING btree (document_id, ordinal)`

### `rag_documents`

_Fuentes documentales y revisión para recuperación RAG._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `title` | `character varying(200)` | No | — | — |
| `manufacturer` | `character varying(120)` | No | — | — |
| `source_url` | `character varying(1000)` | Sí | — | — |
| `origin_label` | `character varying(200)` | No | — | — |
| `edition` | `character varying(120)` | No | — | — |
| `market` | `character varying(80)` | No | — | — |
| `make` | `character varying(80)` | No | — | — |
| `model` | `character varying(120)` | No | — | — |
| `model_year` | `integer` | No | — | — |
| `trim_name` | `character varying(120)` | No | — | — |
| `language_code` | `character varying(20)` | No | — | — |
| `source_date` | `date` | No | — | — |
| `content_sha256` | `character varying(64)` | No | — | — |
| `fingerprint` | `character varying(64)` | No | — | — |
| `status` | `character varying(12)` | No | 'draft'::character varying | — |
| `created_by` | `character varying(36)` | No | — | FK |
| `created_at` | `timestamp(3) without time zone` | No | — | — |
| `reviewed_by` | `character varying(36)` | Sí | — | FK |
| `reviewed_at` | `timestamp(3) without time zone` | Sí | — | — |
| `review_note` | `character varying(1000)` | Sí | — | — |

**Restricciones:**
- `chk_rag_review` (CHECK): `CHECK (status::text = 'draft'::text AND reviewed_by IS NULL AND reviewed_at IS NULL AND review_note IS NULL OR status::text <> 'draft'::text AND reviewed_by IS NOT NULL AND reviewed_at IS NOT NULL AND char_length(review_note::text) >= 10 AND char_length(review_note::text) <= 1000)`
- `chk_rag_status` (CHECK): `CHECK (status::text = ANY (ARRAY['draft'::character varying, 'approved'::character varying, 'withdrawn'::character varying]::text[]))`
- `chk_rag_year` (CHECK): `CHECK (model_year >= 1900 AND model_year <= 2100)`
- `rag_documents_model_year_check` (CHECK): `CHECK (model_year >= 0 AND model_year <= 65535)`
- `rag_documents_ibfk_1` (FK): `FOREIGN KEY (created_by) REFERENCES mycar.users(id) DEFERRABLE`
- `rag_documents_ibfk_2` (FK): `FOREIGN KEY (reviewed_by) REFERENCES mycar.users(id) DEFERRABLE`
- `rag_documents_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `rag_documents_fingerprint`: `CREATE UNIQUE INDEX rag_documents_fingerprint ON mycar.rag_documents USING btree (fingerprint)`

### `rag_retrievals`

_Registro mínimo de recuperaciones de fuentes del RAG._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `user_id` | `character varying(36)` | No | — | FK |
| `vehicle_id` | `character varying(36)` | No | — | FK |
| `query_sha256` | `character varying(64)` | No | — | — |
| `retriever_version` | `character varying(40)` | No | — | — |
| `outcome` | `character varying(30)` | No | — | — |
| `chunk_ids` | `jsonb` | No | — | — |
| `occurred_at` | `timestamp(3) without time zone` | No | — | — |

**Restricciones:**
- `chk_rag_chunk_ids` (CHECK): `CHECK (jsonb_typeof(chunk_ids) = 'array'::text)`
- `chk_rag_outcome` (CHECK): `CHECK (outcome::text = ANY (ARRAY['evidence'::character varying, 'missing_vehicle_details'::character varying, 'no_applicable_source'::character varying, 'no_matching_excerpt'::character varying]::text[]))`
- `rag_retrievals_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `rag_retrievals_ibfk_2` (FK): `FOREIGN KEY (vehicle_id) REFERENCES mycar.vehicles(id) DEFERRABLE`
- `rag_retrievals_pkey` (PK): `PRIMARY KEY (id)`

### `roles`

_Catálogo de roles._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `code` | `character varying(20)` | No | — | PK |
| `name` | `character varying(50)` | No | — | — |

**Restricciones:**
- `roles_pkey` (PK): `PRIMARY KEY (code)`

### `service_catalog`

_Catálogo de servicios del taller._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `code` | `character varying(40)` | No | — | — |
| `name` | `character varying(160)` | No | — | — |
| `category` | `character varying(20)` | No | 'servicio'::character varying | — |
| `description` | `text` | Sí | — | — |
| `estimated_minutes` | `integer` | Sí | — | — |
| `is_active` | `smallint` | No | 1 | — |

**Restricciones:**
- `chk_service_category` (CHECK): `CHECK (category::text = ANY (ARRAY['servicio'::character varying, 'repuesto'::character varying, 'mano_obra'::character varying]::text[]))`
- `chk_service_duration` (CHECK): `CHECK (estimated_minutes IS NULL OR estimated_minutes > 0)`
- `service_catalog_estimated_minutes_check` (CHECK): `CHECK (estimated_minutes >= 0 AND estimated_minutes <= 65535)`
- `service_catalog_is_active_check` (CHECK): `CHECK (is_active = ANY (ARRAY[0, 1]))`
- `service_catalog_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `service_catalog_code`: `CREATE UNIQUE INDEX service_catalog_code ON mycar.service_catalog USING btree (code)`
- `service_catalog_code_fold_unique`: `CREATE UNIQUE INDEX service_catalog_code_fold_unique ON mycar.service_catalog USING btree (mycar.fold_text((code)::text))`

### `service_prices`

_Precio de catálogo por servicio y moneda._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `service_id` | `character varying(36)` | No | — | FK, PK |
| `currency_code` | `character varying(3)` | No | — | FK, PK |
| `unit_price` | `numeric(14,2)` | No | — | — |
| `updated_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_service_price` (CHECK): `CHECK (unit_price >= 0::numeric)`
- `service_prices_ibfk_1` (FK): `FOREIGN KEY (service_id) REFERENCES mycar.service_catalog(id) DEFERRABLE`
- `service_prices_ibfk_2` (FK): `FOREIGN KEY (currency_code) REFERENCES mycar.currencies(code) DEFERRABLE`
- `service_prices_pkey` (PK): `PRIMARY KEY (service_id, currency_code)`

### `service_requests`

_Solicitudes de servicio asociadas a usuario y vehículo._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `requester_id` | `character varying(36)` | No | — | FK |
| `vehicle_id` | `character varying(36)` | No | — | FK |
| `requested_service_id` | `character varying(36)` | Sí | — | FK |
| `subject` | `character varying(160)` | No | — | — |
| `description` | `text` | No | — | — |
| `preferred_at` | `timestamp(3) without time zone` | Sí | — | — |
| `status` | `character varying(20)` | No | 'requested'::character varying | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `updated_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_request_status` (CHECK): `CHECK (status::text = ANY (ARRAY['requested'::character varying, 'confirmed'::character varying, 'cancelled'::character varying]::text[]))`
- `service_requests_ibfk_1` (FK): `FOREIGN KEY (requester_id) REFERENCES mycar.users(id) DEFERRABLE`
- `service_requests_ibfk_2` (FK): `FOREIGN KEY (vehicle_id) REFERENCES mycar.vehicles(id) DEFERRABLE`
- `service_requests_ibfk_3` (FK): `FOREIGN KEY (requested_service_id) REFERENCES mycar.service_catalog(id) DEFERRABLE`
- `service_requests_pkey` (PK): `PRIMARY KEY (id)`

### `supplement_lines`

_Partidas de un presupuesto adicional a una orden._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `supplement_id` | `character varying(36)` | No | — | FK |
| `service_id` | `character varying(36)` | No | — | FK |
| `position_no` | `integer` | No | — | — |
| `description` | `character varying(255)` | No | — | — |
| `category` | `character varying(20)` | No | — | — |
| `quantity` | `integer` | No | — | — |
| `unit_price` | `numeric(14,2)` | No | — | — |
| `vat_rate` | `numeric(5,4)` | No | — | — |

**Restricciones:**
- `chk_supplement_category` (CHECK): `CHECK (category::text = ANY (ARRAY['servicio'::character varying, 'repuesto'::character varying, 'mano_obra'::character varying]::text[]))`
- `chk_supplement_price` (CHECK): `CHECK (unit_price >= 0::numeric)`
- `chk_supplement_quantity` (CHECK): `CHECK (quantity >= 1 AND quantity <= 99)`
- `chk_supplement_vat` (CHECK): `CHECK (vat_rate = 0.1300)`
- `supplement_lines_position_no_check` (CHECK): `CHECK (position_no >= 0 AND position_no <= 65535)`
- `supplement_lines_quantity_check` (CHECK): `CHECK (quantity >= 0 AND quantity <= 65535)`
- `supplement_lines_ibfk_1` (FK): `FOREIGN KEY (supplement_id) REFERENCES mycar.work_order_supplements(id) DEFERRABLE`
- `supplement_lines_ibfk_2` (FK): `FOREIGN KEY (service_id) REFERENCES mycar.service_catalog(id) DEFERRABLE`
- `supplement_lines_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `supplement_lines_uq_supplement_line`: `CREATE UNIQUE INDEX supplement_lines_uq_supplement_line ON mycar.supplement_lines USING btree (supplement_id, position_no)`

### `user_roles`

_Asignación de roles a usuarios._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `user_id` | `character varying(36)` | No | — | FK, PK |
| `role_code` | `character varying(20)` | No | — | FK, PK |
| `assigned_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `assigned_by` | `character varying(36)` | Sí | — | FK |

**Restricciones:**
- `user_roles_ibfk_1` (FK): `FOREIGN KEY (user_id) REFERENCES mycar.users(id) DEFERRABLE`
- `user_roles_ibfk_2` (FK): `FOREIGN KEY (role_code) REFERENCES mycar.roles(code) DEFERRABLE`
- `user_roles_ibfk_3` (FK): `FOREIGN KEY (assigned_by) REFERENCES mycar.users(id) DEFERRABLE`
- `user_roles_pkey` (PK): `PRIMARY KEY (user_id, role_code)`

### `users`

_Cuentas y datos de identidad del sistema._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `email` | `character varying(254)` | No | — | — |
| `password_hash` | `character varying(255)` | No | — | — |
| `full_name` | `character varying(160)` | No | — | — |
| `phone` | `character varying(32)` | Sí | — | — |
| `is_active` | `smallint` | No | 1 | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `updated_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `users_is_active_check` (CHECK): `CHECK (is_active = ANY (ARRAY[0, 1]))`
- `users_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `users_email`: `CREATE UNIQUE INDEX users_email ON mycar.users USING btree (email)`
- `users_email_fold_unique`: `CREATE UNIQUE INDEX users_email_fold_unique ON mycar.users USING btree (mycar.fold_text((email)::text))`

### `vehicles`

_Vehículos registrados por cuenta._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `owner_id` | `character varying(36)` | No | — | FK |
| `make` | `character varying(80)` | No | — | — |
| `model` | `character varying(80)` | No | — | — |
| `model_year` | `integer` | No | — | — |
| `plate` | `character varying(24)` | No | — | — |
| `vin` | `character varying(17)` | Sí | — | — |
| `market` | `character varying(80)` | Sí | — | — |
| `trim_name` | `character varying(120)` | Sí | — | — |
| `photo_url` | `character varying(1024)` | Sí | — | — |
| `photo_author` | `character varying(160)` | Sí | — | — |
| `photo_source_url` | `character varying(1024)` | Sí | — | — |
| `photo_license` | `character varying(100)` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `updated_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |

**Restricciones:**
- `chk_vehicle_year` (CHECK): `CHECK (model_year >= 1886 AND model_year <= 2100)`
- `vehicles_model_year_check` (CHECK): `CHECK (model_year >= 0 AND model_year <= 65535)`
- `vehicles_ibfk_1` (FK): `FOREIGN KEY (owner_id) REFERENCES mycar.users(id) DEFERRABLE`
- `vehicles_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `vehicles_owner_plate_fold_unique`: `CREATE UNIQUE INDEX vehicles_owner_plate_fold_unique ON mycar.vehicles USING btree (owner_id, mycar.fold_text((plate)::text))`
- `vehicles_uq_vehicle_owner_plate`: `CREATE UNIQUE INDEX vehicles_uq_vehicle_owner_plate ON mycar.vehicles USING btree (owner_id, plate)`

### `work_order_checks`

_Comprobaciones realizadas durante una orden._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `work_order_id` | `character varying(36)` | No | — | FK |
| `position_no` | `integer` | No | — | — |
| `label` | `character varying(255)` | No | — | — |
| `completed_by` | `character varying(36)` | Sí | — | FK |
| `completed_at` | `timestamp(3) without time zone` | Sí | — | — |

**Restricciones:**
- `chk_check_completion` (CHECK): `CHECK ((completed_by IS NULL) = (completed_at IS NULL))`
- `work_order_checks_position_no_check` (CHECK): `CHECK (position_no >= 0 AND position_no <= 65535)`
- `work_order_checks_ibfk_1` (FK): `FOREIGN KEY (work_order_id) REFERENCES mycar.work_orders(id) DEFERRABLE`
- `work_order_checks_ibfk_2` (FK): `FOREIGN KEY (completed_by) REFERENCES mycar.users(id) DEFERRABLE`
- `work_order_checks_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `work_order_checks_uq_work_check_position`: `CREATE UNIQUE INDEX work_order_checks_uq_work_check_position ON mycar.work_order_checks USING btree (work_order_id, position_no)`

### `work_order_supplements`

_Versiones de adicionales sujetas a decisión del propietario._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `work_order_id` | `character varying(36)` | No | — | FK |
| `version_no` | `bigint` | No | — | — |
| `currency_code` | `character varying(3)` | No | — | FK |
| `reason` | `character varying(1500)` | No | — | — |
| `status` | `character varying(12)` | No | — | — |
| `client_key` | `character varying(36)` | No | — | — |
| `created_by` | `character varying(36)` | No | — | FK |
| `sent_at` | `timestamp(3) without time zone` | No | — | — |
| `valid_until` | `timestamp(3) without time zone` | No | — | — |
| `owner_note` | `character varying(2000)` | Sí | — | — |
| `decided_by` | `character varying(36)` | Sí | — | FK |
| `decided_at` | `timestamp(3) without time zone` | Sí | — | — |
| `execution_notes` | `character varying(2500)` | Sí | — | — |
| `completed_by` | `character varying(36)` | Sí | — | FK |
| `completed_at` | `timestamp(3) without time zone` | Sí | — | — |

**Restricciones:**
- `chk_supplement_completion` (CHECK): `CHECK (status::text = 'completed'::text AND completed_by IS NOT NULL AND completed_at IS NOT NULL AND char_length(TRIM(BOTH FROM execution_notes)) >= 5 OR status::text <> 'completed'::text AND completed_by IS NULL AND completed_at IS NULL AND execution_notes IS NULL)`
- `chk_supplement_decision` (CHECK): `CHECK ((status::text = ANY (ARRAY['sent'::character varying, 'superseded'::character varying]::text[])) AND decided_by IS NULL AND decided_at IS NULL OR (status::text = ANY (ARRAY['approved'::character varying, 'rejected'::character varying, 'completed'::character varying]::text[])) AND decided_by IS NOT NULL AND decided_at IS NOT NULL)`
- `chk_supplement_expiry` (CHECK): `CHECK (valid_until > sent_at)`
- `chk_supplement_status` (CHECK): `CHECK (status::text = ANY (ARRAY['sent'::character varying, 'approved'::character varying, 'rejected'::character varying, 'completed'::character varying, 'superseded'::character varying]::text[]))`
- `chk_supplement_version` (CHECK): `CHECK (version_no > 0)`
- `work_order_supplements_version_no_check` (CHECK): `CHECK (version_no >= 0 AND version_no <= '4294967295'::bigint)`
- `work_order_supplements_ibfk_1` (FK): `FOREIGN KEY (work_order_id) REFERENCES mycar.work_orders(id) DEFERRABLE`
- `work_order_supplements_ibfk_2` (FK): `FOREIGN KEY (currency_code) REFERENCES mycar.currencies(code) DEFERRABLE`
- `work_order_supplements_ibfk_3` (FK): `FOREIGN KEY (created_by) REFERENCES mycar.users(id) DEFERRABLE`
- `work_order_supplements_ibfk_4` (FK): `FOREIGN KEY (decided_by) REFERENCES mycar.users(id) DEFERRABLE`
- `work_order_supplements_ibfk_5` (FK): `FOREIGN KEY (completed_by) REFERENCES mycar.users(id) DEFERRABLE`
- `work_order_supplements_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `work_order_supplements_uq_supplement_retry`: `CREATE UNIQUE INDEX work_order_supplements_uq_supplement_retry ON mycar.work_order_supplements USING btree (work_order_id, client_key)`
- `work_order_supplements_uq_supplement_version`: `CREATE UNIQUE INDEX work_order_supplements_uq_supplement_version ON mycar.work_order_supplements USING btree (work_order_id, version_no)`

### `work_orders`

_Órdenes de trabajo autorizadas por presupuesto._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `approved_estimate_id` | `character varying(36)` | No | — | FK |
| `mechanic_id` | `character varying(36)` | No | — | FK |
| `status` | `character varying(20)` | No | 'assigned'::character varying | — |
| `notes` | `text` | Sí | — | — |
| `assigned_by` | `character varying(36)` | No | — | FK |
| `assigned_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `started_at` | `timestamp(3) without time zone` | Sí | — | — |
| `ready_at` | `timestamp(3) without time zone` | Sí | — | — |
| `closed_at` | `timestamp(3) without time zone` | Sí | — | — |
| `closed_by` | `character varying(36)` | Sí | — | FK |

**Restricciones:**
- `chk_work_status` (CHECK): `CHECK (status::text = ANY (ARRAY['assigned'::character varying, 'in_progress'::character varying, 'ready'::character varying, 'closed'::character varying]::text[]))`
- `work_orders_ibfk_1` (FK): `FOREIGN KEY (approved_estimate_id) REFERENCES mycar.estimates(id) DEFERRABLE`
- `work_orders_ibfk_2` (FK): `FOREIGN KEY (mechanic_id) REFERENCES mycar.users(id) DEFERRABLE`
- `work_orders_ibfk_3` (FK): `FOREIGN KEY (assigned_by) REFERENCES mycar.users(id) DEFERRABLE`
- `work_orders_ibfk_4` (FK): `FOREIGN KEY (closed_by) REFERENCES mycar.users(id) DEFERRABLE`
- `work_orders_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `work_orders_uq_work_estimate`: `CREATE UNIQUE INDEX work_orders_uq_work_estimate ON mycar.work_orders USING btree (approved_estimate_id)`

### `workflow_executions`

_Registro idempotente de ejecuciones de workflows._

| Columna | Tipo PostgreSQL | Nulo | Default | Clave |
| --- | --- | :---: | --- | --- |
| `id` | `character varying(36)` | No | — | PK |
| `workflow_code` | `character varying(5)` | No | — | — |
| `event_key` | `character varying(120)` | No | — | — |
| `status` | `character varying(20)` | No | — | — |
| `error_code` | `character varying(80)` | Sí | — | — |
| `created_at` | `timestamp(3) without time zone` | No | (CURRENT_TIMESTAMP AT TIME ZONE 'UTC'::text) | — |
| `finished_at` | `timestamp(3) without time zone` | Sí | — | — |

**Restricciones:**
- `chk_workflow_status` (CHECK): `CHECK (status::text = ANY (ARRAY['started'::character varying, 'completed'::character varying, 'failed'::character varying]::text[]))`
- `workflow_executions_pkey` (PK): `PRIMARY KEY (id)`

**Índices únicos adicionales:**
- `workflow_executions_uq_workflow_event`: `CREATE UNIQUE INDEX workflow_executions_uq_workflow_event ON mycar.workflow_executions USING btree (workflow_code, event_key)`

## Relaciones

Las relaciones se documentan en las restricciones **FK** junto a cada tabla y en el diagrama ER. El esquema consultado declara 62 claves foráneas; cada FK referencia una fila y permite cero o varias filas relacionadas del lado dependiente, salvo restricciones de unicidad adicionales.

## Límite del documento

El diccionario es un corte del esquema consultado. Para regenerarlo con las credenciales privadas de base ya configuradas, ejecuta `npm run schema:dictionary`; el script abre una transacción de solo lectura y reemplaza este archivo. El diccionario no representa contenido de filas ni demuestra por sí solo la autorización de las rutas, los respaldos o la operación pública.
