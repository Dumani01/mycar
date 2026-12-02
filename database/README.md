# Base de datos MyCar

La migración `migrations/001_initial.sql` crea 24 tablas en MySQL 8.0 sobre una **base vacía ya seleccionada**. Define roles, CRC y USD; no crea cuentas ni vehículos reales. El presupuesto almacena una moneda y cada partida conserva el IVA inicial de 13 %. Los importes del catálogo se registran de forma independiente en cada moneda. No hay conversión automática.

## Aplicar en MySQL

1. Crear una base `mycar` con `utf8mb4` y un usuario con los permisos necesarios mediante la administración local de MySQL o Workbench. No guardar contraseñas en el repositorio.
2. Abrir el cliente MySQL con ese usuario y seleccionar la base.
3. Ejecutar en orden `SOURCE C:/ruta/al/proyecto/database/migrations/001_initial.sql;`, `SOURCE C:/ruta/al/proyecto/database/migrations/002_appointment_holds.sql;`, `SOURCE C:/ruta/al/proyecto/database/migrations/003_estimate_details.sql;` y `SOURCE C:/ruta/al/proyecto/database/migrations/004_vehicle_variant.sql;`, cambiando la ruta por la real. En una base existente, aplicar una sola vez únicamente las migraciones pendientes.
4. Confirmar con `SHOW TABLES;` y `SELECT code FROM currencies;`.

La migración se probó el 30/11/2026 en MySQL 8.0.46: creó 24 tablas y las dos monedas. `tests/001_schema_smoke.sql` usa cuentas `example.test` y un vehículo ficticio; ejecutarlo **solo en una base de pruebas recién migrada**. El caso positivo produjo subtotal 2000.00 CRC, IVA 260.00 CRC y total 2260.00 CRC. También se comprobaron los rechazos de vehículo inexistente, IVA fuera de 0–100 % y versión duplicada de presupuesto.

El [DER y diccionario](../docs/DER_DICCIONARIO.md) enumeran los 163 campos de la versión inicial y sus relaciones. La autorización de titularidad, estados, cálculo de totales y prevención de dos órdenes por solicitud deberán implementarse en transacciones de la API. Las reglas de agenda, retención y revisión de presupuestos siguen abiertas en [decisiones funcionales](../docs/DECISIONES_FUNCIONALES.md).

La migración `002` añade vencimiento a las reservas de citas. El endpoint de solicitud usa un bloqueo de MySQL para serializar reservas del único puesto y evita solapamientos con reservas vigentes o citas confirmadas. Se probaron sus respuestas con una base simulada; queda pendiente aplicar `002` y repetir el recorrido en MySQL real, ya que el servicio instalado en este equipo no pudo iniciarse desde el proceso actual.

La migración `003` distingue servicios, repuestos y mano de obra en catálogo y partidas, y conserva el comentario del propietario al decidir un presupuesto. La API calcula importes e IVA en el servidor y conserva versiones rechazadas. Las pruebas de API usan una base simulada; falta verificar esta migración y el recorrido completo contra MySQL real.

La migración `004` conserva mercado y versión declarados por el propietario para elegir manuales de mantenimiento. La placa se usa para encontrar un vehículo dentro de su propia cuenta; no se ha conectado una consulta externa por placa ni se infieren datos registrales.

Después de aplicar las migraciones, configurar `backend/.env` con la conexión MySQL y `JWT_SECRET`. Para crear la primera cuenta administrativa, establecer temporalmente `MYCAR_ADMIN_EMAIL`, `MYCAR_ADMIN_NAME` y `MYCAR_ADMIN_PASSWORD` en el entorno local y ejecutar `npm run bootstrap:admin`. El comando crea una cuenta nueva; si el correo ya existe, se detiene sin elevar sus permisos. Retirar esas variables después del alta. No incluir contraseñas en el repositorio ni en la línea de comandos.

El backend de órdenes usa las tablas iniciales `work_orders`, `work_order_checks` y `maintenance_records`: el administrador asigna un presupuesto aprobado a un mecánico activo, el mecánico documenta checklist y observaciones, y el administrador cierra la orden lista. Repetir la petición de cierre devuelve el estado cerrado sin duplicar el registro de mantenimiento. El recorrido está cubierto por una prueba con base simulada; falta la prueba end-to-end con MySQL real y cuentas de taller.
