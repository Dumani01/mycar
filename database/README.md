# Base de datos MyCar

Estado verificado el 6/12/2026: MySQL local activo, migraciones 001–010, 31 tablas InnoDB, 243 campos, 53 relaciones y 45 CHECK. Recuperación y solicitudes de privacidad probadas; restauración 001–010 en instancia aislada PASS. Evidencia vigente: [privacidad](../docs/PRIVACIDAD_2026-12-06.md); los cortes anteriores conservan su alcance histórico.

## Instalación

1. Crear una base vacía `mycar` con `utf8mb4` desde la administración de MySQL o Workbench. Seleccionarla antes de ejecutar SQL.
2. Ejecutar una sola vez, en orden, `migrations/001_initial.sql`, `002_appointment_holds.sql`, `003_estimate_details.sql`, `004_vehicle_variant.sql`, `005_crm.sql`, `006_bug_reports.sql`, `007_appointment_changes.sql`, `008_auth_sessions.sql`, `009_supplements.sql` y `010_privacy_requests.sql`. En instalaciones existentes, aplicar únicamente las pendientes; estos archivos no son idempotentes.
3. Configurar un usuario de aplicación con SELECT, INSERT, UPDATE y DELETE. Las migraciones necesitan otro usuario con permisos DDL. No guardar credenciales en Git ni pasarlas como argumento de comandos.
4. Configurar localmente `backend/.env` con conexión y `JWT_SECRET`. Ejecutar `npm run verify:schema` para comprobar la estructura sin escribir datos.

`CREAR_MYCAR_WORKBENCH.sql` reúne la instalación inicial usada en este equipo. No ejecutarlo sobre una base ya instalada. El [DER y diccionario](../docs/DER_DICCIONARIO.md) describen la versión inicial; las columnas posteriores constan en las migraciones.

## Contrato de las migraciones

| Archivo | Cambio |
| --- | --- |
| 001 | Identidad, vehículos, agenda, catálogo, presupuestos, órdenes, historial e integraciones; semillas de roles y monedas |
| 002 | Vencimiento de reservas propuestas a las 24 h e índice de agenda |
| 003 | Categorías servicio/repuesto/mano de obra y nota del propietario al decidir presupuesto |
| 004 | Mercado y versión declarados del vehículo |
| 005 | CRM administrativo: fichas y actividades |
| 006 | Reportes privados de problemas con reintentos y estado |
| 007 | Solicitudes de cambio de cita con decisión administrativa e historial |
| 008 | Sesiones con vencimiento y revocación persistente; tokens antiguos requieren nuevo login |
| 009 | Propuestas separadas y partidas de trabajo adicional |
| 010 | Detalle y reintentos de solicitudes de privacidad; conserva registros previos |

CRC y USD tienen precios independientes. No hay conversión automática; cada presupuesto usa una moneda y conserva IVA del 13 % en sus partidas. La placa permite encontrar vehículos de la cuenta; no hay consulta registral externa. Las reglas vigentes y pendientes están en [estado de fases](../docs/ESTADO_FASES_2026-12-04.md).

## Verificación

- `npm run verify:schema`: solo SELECT. Compara tablas, motores, campos, relaciones y CHECK activos según las variables de módulos habilitados, seis columnas incrementales con tipos/nulabilidad, índices de agenda/sesiones y unicidad de cambio pendiente, roles y monedas. Imprime SHA-256 de los archivos locales; esto identifica el contrato revisado, no constituye un historial de migraciones aplicado.
- `node --env-file=backend/.env database/tests/api_real_mysql.mjs`: prueba con escrituras. Crea registros QA conservados para inspección; usar únicamente en desarrollo. Verifica registro/login, permisos, fotos, kilometraje y flujo de servicio hasta cierre sin duplicar historial.
- `npm run verify:garage-ui`: requiere API, Vite, MySQL y Chrome. Verifica sesión, fotos y kilometraje desde el garaje en ambos temas y dos anchos. También crea registros QA; no acredita todas las pantallas de taller.

`tests/001_schema_smoke.sql` se usa exclusivamente sobre una base de pruebas recién migrada. No repetirlo sobre una instalación con datos reales.

## Administración y recuperación

Para crear la primera cuenta administrativa, establecer temporalmente `MYCAR_ADMIN_EMAIL`, `MYCAR_ADMIN_NAME` y `MYCAR_ADMIN_PASSWORD` en el entorno local y ejecutar `npm run bootstrap:admin`. El comando no eleva una cuenta existente. Retirar esas variables después del alta.

La aplicación conecta con un usuario limitado; las credenciales permanecen en `backend/.env`, ignorado por Git. Ver [procedimiento de migración y restauración](MIGRACION_Y_RESTAURACION.md) antes de cambiar una base con datos. El ensayo aislado de instalación 001–004, flujo API, respaldo/restauración y arranque de la API restaurada pasó el 4/12/2026. Ejecutar `npm run verify:recovery` para repetirlo con una instancia temporal; ver el informe en `evidence/recovery-2026-12-04.json`. No equivale a ensayar un despliegue productivo con su volumen real de datos.

El instalador combinado CREAR_MYCAR_WORKBENCH.sql conserva el alcance histórico 001–004. Para una instalación nueva aplicar después 005–008; para la base actual ya están aplicadas. Evidencia vigente de restauración: `evidence/recovery-agenda-sessions-2026-12-05.json`. Incluye permisos, concurrencia de cambios de cita, revocación de sesiones y límites de acceso. Las pruebas individuales nuevas son `tests/appointment_changes_real_mysql.mjs` y `tests/auth_sessions_real_mysql.mjs`; el ensayo de recuperación las ejecuta en su instancia aislada.

## Adicionales activados el 6/12/2026

009_supplements.sql aplicada después de 008. Corte 009: 31 tablas, 240 campos, 53 relaciones y 44 CHECK. El estado vigente con 010 se indica al inicio. La API local tiene MYCAR_SUPPLEMENTS_ENABLED=true. En instalaciones nuevas aplicar 009 antes de habilitar esa variable; nunca repetir migraciones existentes. verify:schema toma el contrato ampliado cuando la variable está habilitada. verify:recovery ensaya siempre 001–010 en una instancia independiente. Ver docs/ADICIONALES_2026-12-06.md.

010 se aplica una sola vez después de 009 con el usuario administrativo; la cuenta de aplicación no necesita ALTER. Habilitar `MYCAR_PRIVACY_ENABLED=true` después. `verify:schema` comprueba 243 campos y 45 CHECK con esta variable; `verify:privacy-api/ui` cubren el flujo de solicitudes. No hay purga automática ni modificación de perfiles al resolver solicitudes.
