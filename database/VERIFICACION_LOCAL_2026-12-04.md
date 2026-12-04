# Creación local de MyCar

Fecha: 4 de diciembre de 2026. Servidor local MySQL, conexión Workbench MyCar.

Se ejecutó `CREAR_MYCAR_WORKBENCH.sql` en Workbench tras iniciar MYSQL80 y autenticar el usuario local. No se guardaron credenciales en el repositorio.

Resultados observados en Workbench:

- `SHOW TABLES`: 24 filas.
- Roles: 3 filas.
- Monedas: CRC y USD.
- Consulta de information_schema: 24 tablas base, 35 relaciones de clave foránea y las 6 columnas de las migraciones 002-004.
- La base `mycar` aparece en Schemas.

También se configuró un usuario de aplicación limitado a SELECT, INSERT, UPDATE y DELETE en mycar. Su contraseña y JWT_SECRET están en backend/.env, excluido de Git.

## Recorrido API con MySQL real

`node --env-file=backend/.env database/tests/api_real_mysql.mjs` finalizó PASS. Ejecución: qa1796402000967. Orden: 48ec736e-26d3-4dda-923b-f304a645e9bc.

Comprobado: registro/login de dos propietarios; rechazo de credenciales inválidas; alta de mecánico; vehículo; servicio de catálogo; reserva y confirmación administrativa; presupuesto CRC 1000.00 + IVA 130.00; aprobación del titular; asignación; inicio; checklist y observaciones; cierre e historial persistente. Repetir cierre conserva un solo registro de mantenimiento. Segundo propietario sin acceso al vehículo, presupuesto ni orden ajenos.

Los registros llevan prefijo QA y se conservan para inspección; las contraseñas de prueba son aleatorias y no se publican. Esta prueba escribe datos nuevos: no ejecutarla sobre una base productiva.

Pendiente para cerrar fases: verificación visual UI/API y recarga de sesión, recuperación de contraseña, suplementos de trabajo adicional, y prueba de migración/rollback en base limpia.

## Incremento de fotografías

Ejecución qa1796413363600: PASS. Consulta real a Commons del Corolla: autor Elise240SX, licencia CC BY-SA 4.0. PUT de foto por otro propietario rechazado (404); fuente, URL, autor y licencia verificados por servidor y persistidos en MySQL, comprobados al consultar nuevamente el garaje. La prueba completa terminó con la orden cc157683-389f-4985-bd76-89041b4f42b1. Foto de referencia, no imagen de la unidad. La revisión visual del selector en una cuenta real sigue pendiente.

## Incremento de kilometraje

Ejecución qa1796407716538: PASS. La API persistió 12000 km declarados, rechazó un valor negativo (400), un retroceso a 11999 (409) y lectura/escritura de otro propietario (404). El recorrido completo terminó en la orden 280f9d25-3208-4b44-8516-71a0244dea6f y un único registro de mantenimiento. El frontend incorpora formulario por vehículo; revisión visual pendiente. No se permite afirmar que una lectura declarada proviene de OBD.

## Comprobación reproducible del esquema

4/12/2026, 21:28 UTC: `npm run verify:schema` PASS contra MySQL real usando solo SELECT. Resultado: 24 tablas InnoDB, 35 relaciones dentro de la misma base, 22 CHECK activos, seis columnas de 002–004 con tipos/nulabilidad esperados, índice de reservas, tres roles y CRC/USD. El script compara el contrato SQL versionado y emite sus hashes SHA-256; no aplica migraciones ni acredita un ensayo de restauración. Procedimiento y pendientes en `MIGRACION_Y_RESTAURACION.md`.

## Comprobación visual posterior

Las revisiones visuales de fotos y kilometraje mencionadas arriba como pendientes se realizaron después en el garaje autenticado: ejecución visual1796417791340 PASS. Se cambiaron foto y 12000 a 13000 km desde los botones de la página y se verificó persistencia al recargar; 390/1440 px, claro/oscuro. Evidencia y límites en `docs/VERIFICACION_GARAJE_UI_2026-12-04.md`. El recorrido visual completo del taller sigue pendiente.

## Ensayo aislado y restauración

`npm run verify:recovery`: PASS recovery1796422152058, 4/12/2026 22:09 UTC. Instancia separada MySQL 8.0.46; instalación limpia 001–004, esquema y recorrido API PASS, exportación consistente con mysqldump y restauración en otra base. Todas las filas de las 24 tablas coinciden por hash. Login y garaje sobre API restaurada PASS; SQL de restauración observado en 784 ms con datos QA pequeños. La base habitual no fue modificada. Reporte: `database/evidence/recovery-2026-12-04.json`; procedimiento: `database/MIGRACION_Y_RESTAURACION.md`. Los secretos y el dump están excluidos de Git.
