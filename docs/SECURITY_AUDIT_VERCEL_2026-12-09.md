# Auditoría y seguridad de MyCar · 9 de diciembre de 2026

## Alcance

Auditoría inicial y posterior a los ajustes sobre el proyecto Supabase MyCar (`qfftntgoawrglvxdwcts`), revisión de integridad relacional, sesiones, marketplace y RAG; revisión del video del 9/12 e implementación local de cabeceras y entrada compatible con Vercel. No se modificó ninguna contraseña de Supabase ni se enviaron secretos a servicios externos.

## Estado de Supabase

- PostgreSQL 17.12; 36 tablas, 310 columnas, 62 claves foráneas y 83 restricciones CHECK. RLS habilitado en las 36 tablas.
- Los esquemas internos `mycar` no son accesibles para `anon` ni `authenticated`; el rol `mycar_backend` no tiene atributos de superusuario, creación de roles/bases ni `BYPASSRLS`.
- Las 62 relaciones no presentan huérfanos. Las comprobaciones de propietario de anuncios y solicitudes, presupuestos aprobados, cierres, sesiones, roles, hashes RAG y placas duplicadas no encontraron inconsistencias.
- En la última auditoría, las 26 fotos y 13 fragmentos RAG pasaron sus verificaciones de hash. La auditoría inicial identificó cuatro diferencias de fixtures `QA audit 4`/`QA audit 34`; no se detectaron diferencias fuera de esos registros QA y se conservaron los registros.
- No había funciones de generación ni consultas RAG con hash incorrecto.
- La última auditoría encontró 0 hallazgos. La migración de RLS por propietario, registros relacionados, personal del taller, catálogo compartido y anuncios publicados se aplicó a las 36 tablas; ya no quedan políticas `backend_access` amplias.
- El API pasa el identificador verificado y los roles leídos de la base como configuración local a cada transacción. El alcance de agenda permite comprobar conflictos entre propietarios sin habilitar lectura general fuera de ese flujo.
- Se probaron nueve flujos reales de API en un esquema desechable de Supabase con la nueva migración: registro, reservas, sesiones, reportes, CRM, marketplace, recuperación, privacidad y RAG. También se comprobó que sin contexto no se ven vehículos y que dos propietarios solo leen los suyos.

## Cambios aplicados

La migración `20261209190000_security_baseline.sql` ya se aplicó al proyecto MyCar:

- `audit_events` queda sin permisos `UPDATE` ni `DELETE` para `mycar_backend`; conserva lectura e inserción para el funcionamiento de la bitácora.
- La función de Supabase `public.rls_auto_enable()` deja de ser ejecutable directamente por `anon` y `authenticated`. Conserva la propiedad del disparador DDL administrado por Supabase.
- El script de auditoría ahora diferencia hashes QA esperados de discrepancias reales para evitar falsos positivos.

La migración conserva el SQL para poder reproducir/revisar el cambio. Fue aplicada mediante una transacción administrativa verificada directamente; revisar la reconciliación del historial de migraciones antes de ejecutar `supabase db push`.

La migración `20261209210000_user_scoped_rls.sql` también se aplicó al proyecto MyCar. Verifica el contexto transaccional, reemplaza las políticas abiertas y registra la migración en `mycar_migration.history`. La auditoría completa posterior quedó guardada localmente en `.migration-private/audit-2026-12-09/after-rls/audit.json` (directorio excluido de Git). Se verificó: 36 tablas, 310 columnas, 62 claves foráneas, 83 checks, 1.483 registros y cero hallazgos.

## Medidas del video y Vercel

- Se añadieron CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy` y COOP tanto a las respuestas Express como a las rutas estáticas de Vercel.
- La CSP permite únicamente recursos propios y la API de Commons/fotos Wikimedia usada por el frontend. Se mantiene `unsafe-inline` para estilos porque el diseño usa estilos inline; los scripts no aceptan inline ni `eval`.
- Vercel puede construir el frontend desde Vite en `public/` y ejecutar Express desde el `index.mjs` raíz como una Function.
- Se minimizó el log de errores del servidor: ya no registra el objeto/error completo.
- `npm audit --omit=dev --audit-level=high` reportó cero vulnerabilidades en dependencias de producción.

Cloudflare no se configuró: todavía no hay dominio público definido y la publicación prevista es Vercel. La protección de dominio/WAF se debe activar en Vercel; DNS/WAF de Cloudflare queda para cuando exista un dominio propio.

## Configuración que falta en Vercel

Las funciones serverless usan variables de proyecto, no el `.env` del equipo local. Añadir al proyecto Vercel, en Production y Preview según corresponda, `DB_DRIVER`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_HOST`, `SUPABASE_DB_PORT`, `SUPABASE_DB_USER`, `SUPABASE_DB_PASSWORD`, `SUPABASE_DB_NAME`, `SUPABASE_DB_SCHEMA`, `SUPABASE_DB_CA_FILE`, `JWT_SECRET`, `MYCAR_PUBLIC_ORIGIN`, y las credenciales reales de Gemini, Egobytes y Microsoft OAuth si se habilitan esos servicios. Marcar contraseñas, claves, tokens y JWT como Secret. No usar variables `VITE_*` para secretos.

La base no se expuso a Supabase Data API. Mantener PostgreSQL con TLS y CA verificada. El puerto actual de la conexión de sesión es `5432`; no cambiarlo al pool transaccional `6543` sin adaptar las rutinas de bloqueo advisory, que dependen de una sesión estable.

El archivo local ignorado `backend/.env` ya incluye la conexión activa de PostgreSQL, variables del proyecto y un secreto JWT aleatorio de 64 bytes. El JWT anterior se rotó; las sesiones firmadas con el secreto anterior requieren iniciar sesión de nuevo. Las claves de Gemini y las credenciales/cuenta OAuth de Microsoft 365 siguen vacías porque dependen de valores de las cuentas externas. No se inventaron.

## Pendiente antes de producción

1. Reconciliar el historial de migraciones con la CLI del proyecto antes del próximo `supabase db push`.
2. Configurar variables Secret en Vercel, región de Functions cercana a Supabase, dominio público y reglas de Firewall/WAF; no se hizo un despliegue desde este entorno.
3. Autorizar Microsoft OAuth y completar variables de envío de correo. No hay entrega externa verificada.
4. Ejecutar Semgrep/CodeQL/escaneo DAST en el proyecto desplegado y revisar sus resultados. El análisis de dependencias no sustituye esos controles.
5. Definir excepciones a la retención de 12 meses antes de cualquier purga automática.

Los resultados son una fotografía del estado del 9/12/2026; no confirman un despliegue productivo ni reemplazan la revisión de seguridad del entorno publicado.
