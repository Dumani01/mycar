# MyCar — modelo entidad relación y diccionario de datos

Documento histórico del esquema inicial de MySQL 8 probado el 30 de noviembre de 2026 en una base vacía. Fuente ejecutable: `database/migrations/001_initial.sql`. Para tipos, claves y restricciones del esquema activo después de la migración, consulta [DER_DICCIONARIO_POSTGRESQL_2026-12-12.md](DER_DICCIONARIO_POSTGRESQL_2026-12-12.md), generado desde Supabase en transacción de solo lectura. Las decisiones de agenda, retención y cambios tras rechazo siguen abiertas; el modelo admite versiones sin atribuirles reglas definitivas.

## Relaciones principales

```mermaid
erDiagram
  users ||--o{ user_roles : tiene
  roles ||--o{ user_roles : asigna
  users ||--o{ vehicles : posee
  vehicles ||--o{ mileage_readings : registra
  users ||--o{ service_requests : solicita
  vehicles ||--o{ service_requests : recibe
  service_catalog ||--o{ service_prices : precio
  currencies ||--o{ service_prices : denomina
  service_requests ||--o{ appointments : agenda
  service_requests ||--o{ estimates : cotiza
  estimates ||--o{ estimate_lines : contiene
  currencies ||--o{ estimates : denomina
  estimates ||--o| work_orders : autoriza
  users ||--o{ work_orders : ejecuta
  work_orders ||--o{ work_order_checks : verifica
  work_orders ||--o| maintenance_records : documenta
  users {
    string id PK
    string email UK
  }
  roles {
    string code PK
  }
  user_roles {
    string user_id PK,FK
    string role_code PK,FK
  }
  currencies {
    string code PK
  }
  vehicles {
    string id PK
    string owner_id FK
    string plate
  }
  mileage_readings {
    string id PK
    string vehicle_id FK
    int value_km
  }
  service_catalog {
    string id PK
    string code UK
  }
  service_prices {
    string service_id PK,FK
    string currency_code PK,FK
    decimal unit_price
  }
  service_requests {
    string id PK
    string requester_id FK
    string vehicle_id FK
  }
  appointments {
    string id PK
    string request_id FK
    int version_no
  }
  estimates {
    string id PK
    string request_id FK
    string currency_code FK
  }
  estimate_lines {
    string id PK
    string estimate_id FK
    decimal vat_rate
  }
  work_orders {
    string id PK
    string approved_estimate_id FK
    string mechanic_id FK
  }
  work_order_checks {
    string id PK
    string work_order_id FK
  }
  maintenance_records {
    string id PK
    string work_order_id FK,UK
  }
```

La titularidad del vehículo se obtiene de `vehicles.owner_id`; no se duplica en la solicitud. `requester_id` identifica a quien la presentó. El backend debe verificar que el solicitante puede actuar sobre ese vehículo. La orden referencia un presupuesto; comprobar que está aprobado y evitar dos órdenes para la misma solicitud requiere una transacción que bloquee la fila de la solicitud.

## Gobernanza y automatización

```mermaid
erDiagram
  users ||--o{ password_reset_tokens : recupera
  users ||--o{ consents : acepta
  policy_versions ||--o{ consents : versiona
  users ||--o{ privacy_requests : solicita
  users ||--o{ notifications : recibe
  users ||--o{ ai_executions : utiliza
  users ||--o{ integration_logs : inicia
  users ||--o{ audit_events : realiza
  users {
    string id PK
  }
  password_reset_tokens {
    string id PK
    string user_id FK
    string token_hash UK
  }
  policy_versions {
    string id PK
    string content_sha256
  }
  consents {
    string id PK
    string user_id FK
    string policy_version_id FK
  }
  privacy_requests {
    string id PK
    string user_id FK
  }
  notifications {
    string id PK
    string recipient_id FK
    string event_key UK
  }
  ai_executions {
    string id PK
    string user_id FK
    string agent_code
  }
  integration_logs {
    string id PK
    string user_id FK
  }
  audit_events {
    string id PK
    string actor_id FK
    string entity_id
  }
  workflow_executions {
    string id PK
    string workflow_code
    string event_key
  }
```

Las ejecuciones n8n se vinculan al evento por `workflow_code` y `event_key`; la combinación es única para deduplicar. Los logs de IA e integraciones no guardan prompts, claves ni respuestas personales completas.

## Diccionario por tabla

### ai_executions

Uso y resultado de cada agente sin almacenar el prompt personal.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `agent_code` | `char(5)` | No | MUL | Identificador AG-01 a AG-08. |
| `user_id` | `char(36)` | No | MUL | Usuario relacionado. |
| `provider` | `varchar(40)` | Sí | — | Proveedor externo. |
| `model_name` | `varchar(100)` | Sí | — | Modelo generativo utilizado. |
| `status` | `varchar(20)` | No | — | Estado actual del registro. |
| `error_code` | `varchar(80)` | Sí | — | Código técnico de error sin datos personales. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |
| `finished_at` | `datetime(3)` | Sí | — | Fin de ejecución en UTC. |

### appointments

Versiones de la cita y decisión del taller.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `request_id` | `char(36)` | No | MUL | Solicitud relacionada. |
| `version_no` | `smallint unsigned` | No | — | Número de versión dentro de su solicitud. |
| `scheduled_at` | `datetime(3)` | No | MUL | Fecha y hora acordadas en UTC. |
| `estimated_minutes` | `smallint unsigned` | Sí | — | Duración estimada; no confirma disponibilidad. |
| `status` | `varchar(20)` | No | — | Estado actual del registro. |
| `decided_by` | `char(36)` | Sí | MUL | Usuario que tomó la decisión. |
| `decided_at` | `datetime(3)` | Sí | — | Fecha de decisión en UTC. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |

### audit_events

Rastro mínimo de acciones sobre entidades.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `actor_id` | `char(36)` | Sí | MUL | Usuario que realizó la acción. |
| `action` | `varchar(100)` | No | — | Acción auditada. |
| `entity_type` | `varchar(60)` | No | MUL | Tipo de entidad afectada. |
| `entity_id` | `char(36)` | No | — | Identificador de entidad afectada. |
| `occurred_at` | `datetime(3)` | No | — | Instante de la acción en UTC. |

### consents

Aceptación de una versión de política por usuario.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `user_id` | `char(36)` | No | MUL | Usuario relacionado. |
| `policy_version_id` | `char(36)` | No | MUL | Versión de política aceptada. |
| `accepted_at` | `datetime(3)` | No | — | Aceptación en UTC. |
| `revoked_at` | `datetime(3)` | Sí | — | Revocación en UTC. |

### currencies

Monedas permitidas para precios y presupuestos.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `code` | `char(3)` | No | PRI | Código estable. |
| `name` | `varchar(40)` | No | — | Nombre visible. |

### estimate_lines

Partidas congeladas con precio y tasa de IVA aplicados.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `estimate_id` | `char(36)` | No | MUL | Estimate id. |
| `service_id` | `char(36)` | Sí | MUL | Servicio de catálogo relacionado. |
| `position_no` | `smallint unsigned` | No | — | Orden de la partida o comprobación. |
| `description` | `varchar(255)` | No | — | Descripción del registro. |
| `quantity` | `decimal(10,2)` | No | — | Cantidad de la partida. |
| `unit_price` | `decimal(14,2)` | No | — | Precio unitario sin conversión automática. |
| `vat_rate` | `decimal(5,4)` | No | — | Tasa de IVA de esta partida; valor inicial 0,13. |

### estimates

Versiones de presupuesto en una sola moneda.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `request_id` | `char(36)` | No | MUL | Solicitud relacionada. |
| `version_no` | `smallint unsigned` | No | — | Número de versión dentro de su solicitud. |
| `currency_code` | `char(3)` | No | MUL | Código de moneda CRC o USD. |
| `status` | `varchar(20)` | No | MUL | Estado actual del registro. |
| `created_by` | `char(36)` | No | MUL | Created by. |
| `sent_at` | `datetime(3)` | Sí | — | Fecha de envío en UTC. |
| `decided_by` | `char(36)` | Sí | MUL | Usuario que tomó la decisión. |
| `decided_at` | `datetime(3)` | Sí | — | Fecha de decisión en UTC. |
| `valid_until` | `datetime(3)` | Sí | — | Vigencia del presupuesto, si se define. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |

### integration_logs

Resultado de llamadas a servicios externos.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `provider` | `varchar(50)` | No | MUL | Proveedor externo. |
| `operation` | `varchar(80)` | No | — | Operación externa ejecutada. |
| `user_id` | `char(36)` | Sí | MUL | Usuario relacionado. |
| `status` | `varchar(20)` | No | — | Estado actual del registro. |
| `error_code` | `varchar(80)` | Sí | — | Código técnico de error sin datos personales. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |

### maintenance_records

Resumen histórico del servicio cerrado.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `work_order_id` | `char(36)` | No | UNI | Orden de trabajo relacionada. |
| `summary` | `text` | No | — | Resumen final del mantenimiento. |
| `recorded_at` | `datetime(3)` | No | — | Fecha de registro en UTC. |

### mileage_readings

Historial de kilometraje y procedencia de cada lectura.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `vehicle_id` | `char(36)` | No | MUL | Vehículo relacionado. |
| `value_km` | `int unsigned` | No | — | Kilometraje en kilómetros. |
| `source` | `varchar(20)` | No | — | Procedencia declarada o verificada. |
| `recorded_by` | `char(36)` | No | MUL | Usuario que registró el dato. |
| `recorded_at` | `datetime(3)` | No | — | Fecha de registro en UTC. |

### notifications

Avisos internos con clave de deduplicación.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `recipient_id` | `char(36)` | No | MUL | Usuario destinatario. |
| `event_key` | `varchar(120)` | No | UNI | Clave para evitar duplicados. |
| `message` | `varchar(500)` | No | — | Contenido visible del aviso. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |
| `read_at` | `datetime(3)` | Sí | — | Lectura del aviso en UTC. |

### password_reset_tokens

Tokens de recuperación almacenados como hash y con vencimiento.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `user_id` | `char(36)` | No | MUL | Usuario relacionado. |
| `token_hash` | `char(64)` | No | UNI | Hash SHA-256 del token de recuperación. |
| `expires_at` | `datetime(3)` | No | — | Vencimiento en UTC. |
| `used_at` | `datetime(3)` | Sí | — | Uso del token en UTC. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |

### policy_versions

Versiones vigentes o históricas de privacidad y condiciones.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `kind` | `varchar(20)` | No | MUL | Tipo del registro. |
| `version_label` | `varchar(30)` | No | — | Etiqueta de versión de política. |
| `content_sha256` | `char(64)` | No | — | Huella del contenido publicado. |
| `effective_at` | `datetime(3)` | No | — | Inicio de vigencia en UTC. |

### privacy_requests

Solicitudes de acceso, rectificación o supresión.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `user_id` | `char(36)` | No | MUL | Usuario relacionado. |
| `kind` | `varchar(20)` | No | — | Tipo del registro. |
| `status` | `varchar(20)` | No | MUL | Estado actual del registro. |
| `requested_at` | `datetime(3)` | No | — | Requested at. |
| `processed_at` | `datetime(3)` | Sí | — | Fecha de resolución en UTC. |
| `processed_by` | `char(36)` | Sí | MUL | Administrador que resolvió. |
| `resolution_note` | `text` | Sí | — | Motivo documentado de resolución. |

### roles

Catálogo de los tres roles del taller.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `code` | `varchar(20)` | No | PRI | Código estable. |
| `name` | `varchar(50)` | No | — | Nombre visible. |

### service_catalog

Servicios que puede ofrecer el taller.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `code` | `varchar(40)` | No | UNI | Código estable. |
| `name` | `varchar(160)` | No | — | Nombre visible. |
| `description` | `text` | Sí | — | Descripción del registro. |
| `estimated_minutes` | `smallint unsigned` | Sí | — | Duración estimada; no confirma disponibilidad. |
| `is_active` | `tinyint(1)` | No | — | Cuenta o servicio habilitado. |

### service_prices

Precio actual de un servicio en CRC o USD; no es conversión.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `service_id` | `char(36)` | No | PRI | Servicio de catálogo relacionado. |
| `currency_code` | `char(3)` | No | PRI | Código de moneda CRC o USD. |
| `unit_price` | `decimal(14,2)` | No | — | Precio unitario sin conversión automática. |
| `updated_at` | `datetime(3)` | No | — | Última actualización en UTC. |

### service_requests

Solicitud inicial del propietario y fecha preferida.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `requester_id` | `char(36)` | No | MUL | Usuario que presentó la solicitud. |
| `vehicle_id` | `char(36)` | No | MUL | Vehículo relacionado. |
| `requested_service_id` | `char(36)` | Sí | MUL | Requested service id. |
| `subject` | `varchar(160)` | No | — | Motivo breve. |
| `description` | `text` | No | — | Descripción del registro. |
| `preferred_at` | `datetime(3)` | Sí | — | Fecha y hora preferidas por propietario en UTC. |
| `status` | `varchar(20)` | No | MUL | Estado actual del registro. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |
| `updated_at` | `datetime(3)` | No | — | Última actualización en UTC. |

### user_roles

Asignaciones de rol a cada usuario.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `user_id` | `char(36)` | No | PRI | Usuario relacionado. |
| `role_code` | `varchar(20)` | No | PRI | Rol asignado. |
| `assigned_at` | `datetime(3)` | No | — | Fecha de asignación en UTC. |
| `assigned_by` | `char(36)` | Sí | MUL | Administrador que asignó. |

### users

Identidad y datos de cuenta.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `email` | `varchar(254)` | No | UNI | Correo único de acceso. |
| `password_hash` | `varchar(255)` | No | — | Hash de contraseña; nunca texto plano. |
| `full_name` | `varchar(160)` | No | — | Nombre de la persona. |
| `phone` | `varchar(32)` | Sí | — | Teléfono opcional. |
| `is_active` | `tinyint(1)` | No | — | Cuenta o servicio habilitado. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |
| `updated_at` | `datetime(3)` | No | — | Última actualización en UTC. |

### vehicles

Vehículos asociados a un propietario y crédito de fotografía de referencia.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `owner_id` | `char(36)` | No | MUL | Propietario del vehículo. |
| `make` | `varchar(80)` | No | — | Marca del vehículo. |
| `model` | `varchar(80)` | No | — | Modelo del vehículo. |
| `model_year` | `smallint unsigned` | No | — | Año del modelo. |
| `plate` | `varchar(24)` | No | — | Placa declarada. |
| `vin` | `char(17)` | Sí | MUL | VIN opcional de 17 caracteres. |
| `photo_url` | `varchar(1024)` | Sí | — | URL de fotografía de referencia. |
| `photo_author` | `varchar(160)` | Sí | — | Autor acreditado. |
| `photo_source_url` | `varchar(1024)` | Sí | — | Fuente de la fotografía. |
| `photo_license` | `varchar(100)` | Sí | — | Licencia de la imagen. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |
| `updated_at` | `datetime(3)` | No | — | Última actualización en UTC. |

### work_order_checks

Comprobaciones documentadas por mecánico.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `work_order_id` | `char(36)` | No | MUL | Orden de trabajo relacionada. |
| `position_no` | `smallint unsigned` | No | — | Orden de la partida o comprobación. |
| `label` | `varchar(255)` | No | — | Label. |
| `completed_by` | `char(36)` | Sí | MUL | Mecánico que completó. |
| `completed_at` | `datetime(3)` | Sí | — | Finalización del ítem en UTC. |

### work_orders

Orden asignada tras aprobar un presupuesto.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `approved_estimate_id` | `char(36)` | No | UNI | Presupuesto aprobado que originó la orden. |
| `mechanic_id` | `char(36)` | No | MUL | Mecánico asignado. |
| `status` | `varchar(20)` | No | — | Estado actual del registro. |
| `notes` | `text` | Sí | — | Observaciones técnicas. |
| `assigned_by` | `char(36)` | No | MUL | Administrador que asignó. |
| `assigned_at` | `datetime(3)` | No | — | Fecha de asignación en UTC. |
| `started_at` | `datetime(3)` | Sí | — | Inicio del trabajo en UTC. |
| `ready_at` | `datetime(3)` | Sí | — | Listo para cierre en UTC. |
| `closed_at` | `datetime(3)` | Sí | — | Cierre en UTC. |
| `closed_by` | `char(36)` | Sí | MUL | Administrador que cerró. |

### workflow_executions

Ejecuciones n8n con clave única por evento.

| Campo | Tipo MySQL | Nulo | Clave | Propósito |
| --- | --- | --- | --- | --- |
| `id` | `char(36)` | No | PRI | Identificador único. |
| `workflow_code` | `char(5)` | No | MUL | Identificador WF-01 a WF-03. |
| `event_key` | `varchar(120)` | No | — | Clave para evitar duplicados. |
| `status` | `varchar(20)` | No | — | Estado actual del registro. |
| `error_code` | `varchar(80)` | Sí | — | Código técnico de error sin datos personales. |
| `created_at` | `datetime(3)` | No | — | Creación en UTC. |
| `finished_at` | `datetime(3)` | Sí | — | Fin de ejecución en UTC. |

## Reglas de integridad y límites

- `DECIMAL(14,2)` conserva importes; una consulta puede calcular subtotal, IVA y total por presupuesto. No se mezclan CRC y USD en un presupuesto y no hay conversión implícita.
- La tasa inicial de IVA es `0.1300` por partida; permanece como instantánea histórica aunque el catálogo o la política cambien.
- Llaves foráneas, claves únicas y `CHECK` cubren referencias y rangos. Las transiciones, titularidad en cada endpoint, revisión humana y cálculos se implementarán en la API con transacciones.
- Los timestamps se escriben en UTC y se presentan en la zona de Costa Rica desde la aplicación.
- No se insertan cuentas o vehículos reales en la migración. El archivo de prueba utiliza direcciones `example.test` y datos ficticios.

## Revisión vigente al 4/12/2026: migraciones 001–004

La descripción anterior conserva el detalle de los 163 campos iniciales. La base actual tiene **169 campos**, 24 tablas, 35 relaciones y 22 CHECK activos. Se contrastó contra `information_schema` mediante `npm run verify:schema`. El ensayo de instalación limpia, exportación/restauración y arranque de la API restaurada está aprobado en `database/evidence/recovery-2026-12-04.json`.

### Ampliación del diccionario

| Tabla y campo | Tipo | Nulo | Dependencia y finalidad |
| --- | --- | --- | --- |
| appointments.expires_at | DATETIME(3) | Sí | Depende de la versión concreta de cita; caducidad de reserva propuesta. Índice compuesto status/scheduled_at/expires_at |
| service_catalog.category | VARCHAR(20) | No | Categoría vigente de la entrada: servicio, repuesto o mano_obra; CHECK de dominio |
| estimate_lines.category | VARCHAR(20) | No | Categoría histórica de la partida emitida, independiente de futuros cambios de catálogo; CHECK de dominio |
| estimates.owner_note | TEXT | Sí | Nota de decisión del propietario para esa versión de presupuesto |
| vehicles.market | VARCHAR(80) | Sí | Mercado declarado de la unidad; no inferido desde la placa |
| vehicles.trim_name | VARCHAR(120) | Sí | Versión/acabado declarado de la unidad; no inferido desde marca y modelo |

### Revisión de dependencias funcionales y 3FN

Revisión del modelo 001–004 bajo las reglas documentadas de MyCar, no una prueba automática universal de normalización. Cada hecho tiene una fila con clave; los nombres o descripciones no se presuponen únicos salvo restricción explícita. Las relaciones de muchos a muchos y los elementos repetidos se separan en tablas.

| Tablas | Claves y dependencia revisada |
| --- | --- |
| roles, currencies | El código identifica el nombre; las entidades que lo usan guardan el código, sin repetir el nombre |
| users, user_roles, password_reset_tokens | Usuario por id y correo alternativo único; asignación depende del par usuario/rol completo; cada token identifica una emisión con su vencimiento y estado |
| policy_versions, consents, privacy_requests | Versión por id o par tipo/etiqueta; consentimiento por usuario/versión; solicitud de privacidad como evento individual. El texto de política no se duplica en cada consentimiento |
| vehicles, mileage_readings | Ficha por id y par propietario/placa único; lectura como hecho fechado separado. Modelo, mercado y versión son datos declarados de una unidad, sin asumir equivalencias globales por nombre. Créditos de foto son la instantánea de referencia guardada con la ficha |
| service_catalog, service_prices | Entrada por id/código; precio depende del par servicio/moneda completo, no solo del servicio. Nombre de moneda separado |
| service_requests, appointments | Solicitud por id; solicitante es actor del evento y no se deriva de una supuesta propiedad futura. Cita por id o solicitud/versión; horario, duración y vencimiento pertenecen a esa versión |
| estimates, estimate_lines | Presupuesto por id o solicitud/versión; partida por id o presupuesto/posición. Descripción, categoría, precio e IVA son condiciones históricas de la partida emitida, no valores actuales derivados del catálogo. No se almacenan subtotal/IVA/total calculados |
| work_orders, work_order_checks, maintenance_records | Orden por id o presupuesto aprobado único; comprobación por id o orden/posición; mantenimiento por id u orden única. No se repiten datos actuales del propietario o vehículo en la orden |
| notifications, audit_events | Notificación por id/evento único; auditoría por evento individual con referencia al actor y entidad, sin copiar su perfil |
| ai_executions, integration_logs, workflow_executions | Cada ejecución es un evento con resultado propio; workflow también identificado por código/evento. No se supone que un proveedor determine un modelo o resultado único |

**Resultado:** no se identifican grupos repetidos, dependencias parciales respecto de las claves compuestas ni dependencias transitivas entre atributos actuales bajo esas reglas. Las instantáneas de presupuestos representan el acuerdo histórico, por lo que un cambio posterior de catálogo no debe alterar sus partidas. Esta conclusión depende del significado de los atributos: si se introducen entidades maestras o reglas nuevas, se vuelve a revisar; no se afirma que las restricciones SQL por sí solas demuestren 3FN.

### Integridad fuera de la normalización

La 3FN no acredita autorización ni reglas temporales. Titularidad, roles, estados, solapamientos y cierre idempotente se comprobaron con API/MySQL real; suplementos y cancelación/reprogramación siguen pendientes en 2.3. Las tablas de privacidad e integraciones aún no acreditan implementación de sus servicios. No se han activado purgas de retención ni datos OBD reales.

## Ampliación 005–006: CRM y reportes (5/12/2026)

La base actual contiene 27 tablas, 197 campos, 41 relaciones y 30 CHECK activos, verificados contra MySQL. El cierre histórico del modelo 001–004 conserva su evidencia; esta ampliación incorpora tres entidades:

| Tabla | Campos y claves | Dependencias |
| --- | --- | --- |
| crm_contacts | id PK; user_id FK/único opcional; full_name, email único opcional, phone; stage; created_by FK; created_at, updated_at | Prospecto con identidad propia o ficha de usuario con identidad consultada en users, nunca ambas. Etapa y creación pertenecen a la ficha |
| crm_activities | id PK; contact_id FK; kind, title, body, due_at; completed_at, completed_by FK; created_by FK; created_at | Actividad individual del contacto. Nota sin vencimiento; tarea con vencimiento y autor de cierre. No se repite la identidad del contacto |
| bug_reports | id PK; reporter_id FK; client_key; title, description, category, status; created_at, updated_at | Reporte por id y clave alternativa usuario/reintento. Texto plano y estado por reporte; no se copia identidad del usuario |

No se introducen grupos repetidos ni dependencias parciales sobre las claves alternativas bajo estas reglas. Las listas de vehículos/servicios del CRM son consultas a entidades existentes. Referencia ejecutable: migraciones 005 y 006; evidencia de instalación y restauración: `database/evidence/recovery-crm-reports-2026-12-05.json`.

## Ampliación 007–008: cambios de agenda y sesiones (5/12/2026)

Contrato verificado con MySQL: **29 tablas, 215 campos, 46 relaciones y 35 CHECK activos**. Se añaden 18 campos; los cortes anteriores se conservan como históricos. Evidencia: `database/evidence/recovery-agenda-sessions-2026-12-05.json`.

| Tabla y campo | Tipo / nulabilidad | Clave y finalidad |
| --- | --- | --- |
| appointment_changes.id | CHAR(36), no nulo | PK de la petición |
| appointment_changes.request_id | CHAR(36), no nulo | FK a service_requests; solicitud afectada |
| appointment_changes.base_appointment_id | CHAR(36), no nulo | FK a appointments; versión concreta que se propone cambiar |
| appointment_changes.requested_by | CHAR(36), no nulo | FK a users; actor solicitante |
| appointment_changes.kind | VARCHAR(12), no nulo | cancel o reschedule |
| appointment_changes.scheduled_at | DATETIME(3), nulo | Fecha destino UTC, obligatoria solo al reprogramar |
| appointment_changes.reason | VARCHAR(1500), no nulo | Motivo en texto plano, entre 5 y 1500 caracteres sin espacios laterales |
| appointment_changes.status | VARCHAR(12), no nulo | pending, approved o rejected |
| appointment_changes.decision_note | VARCHAR(2000), nulo | Respuesta administrativa en texto plano |
| appointment_changes.decided_by | CHAR(36), nulo | FK a users; actor de la decisión |
| appointment_changes.decided_at | DATETIME(3), nulo | Fecha UTC de decisión |
| appointment_changes.created_at | DATETIME(3), no nulo | Fecha UTC de solicitud; la API escribe UTC explícito |
| appointment_changes.pending_request_id | CHAR(36), generado almacenado | request_id solo si pending; UNIQUE permite una petición pendiente por solicitud |
| auth_sessions.id | CHAR(36), no nulo | PK UUID; jti del JWT, sin guardar el token |
| auth_sessions.user_id | CHAR(36), no nulo | FK a users; titular de la sesión |
| auth_sessions.expires_at | DATETIME(3), no nulo | Vencimiento UTC, posterior a creación |
| auth_sessions.revoked_at | DATETIME(3), nulo | Revocación UTC; no anterior a creación |
| auth_sessions.created_at | DATETIME(3), no nulo | Creación UTC explícita |

Cada petición conserva su propia decisión; la referencia a la cita base permite rechazar aprobaciones sobre versiones ya reemplazadas. La columna generada de unicidad es una proyección técnica del estado, no un dato editable ni una copia manual del hecho. La sesión es una emisión individual: su expiración y revocación no se derivan únicamente del usuario. No se repiten perfiles ni se almacenan JWT completos. Las transiciones, titularidad y capacidad se verifican en la API, no por la normalización.
