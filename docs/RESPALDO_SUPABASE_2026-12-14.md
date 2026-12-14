# Respaldo y restauración de MyCar

Estado al 14/12/2026: el panel Database > Backups del proyecto MyCar indica que el plan Free **no incluye respaldos automáticos**. No hay respaldo alojado ni restauración ensayada. El script `backup:supabase` prepara una copia lógica manual del esquema privado `mycar`; todavía no se ha ejecutado porque en este equipo faltan `pg_dump` y `pg_restore`.

## Copia manual

1. Instalar las herramientas cliente oficiales de PostgreSQL de una versión igual o superior a la del servidor. Establecer `PG_BIN_DIR` si no están en `PATH`.
2. Ejecutar `npm run backup:supabase`. El comando lee `backend/.env.postgres`, verifica el identificador del proyecto MyCar y usa TLS con la CA configurada. La contraseña pasa al proceso hijo por `PGPASSWORD`, no por argumentos de la línea de comandos.
3. Conservar el archivo `.dump` y su manifiesto SHA-256 de `.migration-private/backups/` en un destino privado separado del equipo. Esa carpeta está excluida de Git; el archivo contiene datos personales. Comprobar el SHA-256 después de la transferencia.

El script ejecuta `pg_dump` en formato personalizado, después `pg_restore --list` para comprobar que el archivo es legible. La copia incluye solo `mycar`: roles, permisos externos, Auth, Storage y configuración de Supabase requieren recuperación separada. Una lista legible **no demuestra** que la restauración funcione.

## Ensayo de restauración pendiente

Restaurar el archivo en una base de ensayo aislada de MyCar, nunca sobre el esquema activo. Verificar migraciones, 36 tablas, restricciones, usuarios de aplicación y un recorrido de propietario, mecánico y administrador. Medir RPO y RTO reales. Preparar también la reversión del despliegue Vercel y comprobar que no se pierdan escrituras posteriores al respaldo. Hasta completar ese ensayo, las fases 2.1, 2.6 y 4.3 siguen parciales.

Referencia: [Supabase Database Backups](https://supabase.com/docs/guides/platform/backups) recomienda exportaciones regulares y copias fuera del proyecto para Free.
