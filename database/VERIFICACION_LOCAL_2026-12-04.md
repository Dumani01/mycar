# Creación local de MyCar

Fecha: 4 de diciembre de 2026. Servidor local MySQL, conexión Workbench MyCar.

Se ejecutó `CREAR_MYCAR_WORKBENCH.sql` en Workbench tras iniciar MYSQL80 y autenticar el usuario local. No se guardaron credenciales en el repositorio.

Resultados observados en Workbench:

- `SHOW TABLES`: 24 filas.
- Roles: 3 filas.
- Monedas: CRC y USD.
- Consulta de information_schema: 24 tablas base, 35 relaciones de clave foránea y las 6 columnas de las migraciones 002-004.
- La base `mycar` aparece en Schemas.

Esto verifica creación y estructura. La conexión del backend mediante un usuario de aplicación y las pruebas completas del flujo con datos persistentes siguen pendientes.
