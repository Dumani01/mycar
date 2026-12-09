# Migración de MyCar a Supabase

Corte de trabajo: 9 de diciembre de 2026, Costa Rica. Rama `feat/supabase-migration`; punto de recuperación `backup/mysql-before-supabase-2026-12-09` desde `3d6d569`.

## Destino y estado

Organización **MyCar**, proyecto **MyCar**, referencia `qfftntgoawrglvxdwcts`, región `us-east-2`, plan gratuito. La organización es independiente. PostgreSQL 17.12 saludable, zona UTC y conexión mediante Supavisor en modo sesión, puerto 5432, con TLS y certificado verificado.

**Migración local terminada. La página y su API utilizan Supabase/PostgreSQL.** Se detuvo el servidor MySQL de la aplicación (no el servicio de base de datos), se exportó la copia final sin escrituras de la API y se comparó cada campo con Supabase antes del cambio. No se eliminó MySQL.

## Datos y esquema

- Copia consistente de las 36 tablas InnoDB: 310 columnas y 1.482 registros al exportar. Cada archivo tiene SHA-256.
- Se preservaron UUID, hashes bcrypt, sesiones, importes decimales sin conversión a coma flotante, JSON, fotos binarias, fuentes y auditoría.
- Ensayo PostgreSQL local mediante PGlite y posterior importación en Supabase: comparación de **cada campo** contra la copia, no solamente conteos. RLS activada en 36 tablas, 62 FK y 60 CHECK de origen; se añaden límites para los tipos que eran UNSIGNED y booleanos enteros.
- Esquema privado `mycar`; `anon`, `authenticated` y `PUBLIC` no reciben uso ni lectura. No se copian datos a `auth.users`, ni se cambia el sistema de identidad a Supabase Auth.
- Historial de importación en `mycar_migration.history`, separado de tablas funcionales y fuera del alcance del usuario de la aplicación.

Los DATETIME históricos conservan su valor literal. MySQL tenía registros con procedencia local/UTC mezclada: **no sumar seis horas a todas las fechas**. Las escrituras nuevas y el controlador PostgreSQL usan UTC. Una depuración histórica de fechas requiere evidencia por columna/registro y queda separada de la migración.

## Seguridad de la conexión

`backend/.env.supabase` contiene la conexión administrativa únicamente para preparar/verificar la migración. `backend/.env.postgres` contiene una contraseña distinta y aleatoria para `mycar_backend`; los dos archivos están excluidos de Git. Los datos exportados y registros privados están en `.migration-private/`, excluido y con herencia de permisos de Windows retirada.

`mycar_backend` no es superusuario, no puede crear tablas/roles/bases ni saltarse RLS. Tiene SELECT/INSERT/UPDATE/DELETE sobre `mycar`. Sus políticas permiten al servidor operar las filas del taller; **el aislamiento por propietario y rol sigue en Express**, como antes. Esta cuenta nunca se entrega al navegador. RLS no reemplaza los controles HTTP.

Se verificó con la cuenta limitada que puede leer los datos y que no puede crear tablas ni leer el historial privado de migración. No se utiliza `rejectUnauthorized:false`.

Certificado público obtenido desde el enlace del panel Database → Settings:
[Supabase CA 2021](https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt).
SHA-256 del archivo: `700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7`.

## Adaptación del servidor

`backend/postgres.mjs` conserva el contrato `execute`, `query`, transacciones y `affectedRows` utilizado por los repositorios. Los parámetros se enlazan como `$1`, `$2`, etc.; los valores del usuario nunca se interpolan en SQL. Los aliases camelCase mantienen el contrato JSON existente. Se conservan importes numéricos como cadenas y enteros seguros como números.

Adaptaciones: fechas e intervalos UTC, agregación de roles, upsert CRM, búsqueda de texto RAG, códigos de error y bloqueos de agenda. El bloqueo de agenda utiliza advisory lock en la misma conexión de sesión, con espera máxima de cinco segundos y liberación explícita; si la liberación falla, se descarta la conexión.

MySQL utilizaba comparación de texto sin distinguir mayúsculas y acentos. La segunda migración incorpora `fold_text`, que normaliza NFD, elimina marcas combinantes y convierte a minúsculas. Se usa en búsquedas, cobertura RAG, correo, placa, marca/modelo y código; cuatro índices adicionales conservan unicidad sin distinguir mayúsculas/acentos en correos, placa por propietario y códigos de catálogo. No se introduce una colación no determinista incompatible con LIKE en PostgreSQL 17. Esta normalización cubre el texto latino de MyCar, sin prometer equivalencia universal con todas las reglas Unicode de la colación MySQL.

El índice GIN de RAG usa la misma normalización que la consulta. La búsqueda sigue siendo léxica; no incorpora embeddings ni generación. Su versión se registra separada de MySQL.

## Reproducción

Los comandos siguientes crean artefactos privados o datos de prueba; leer los scripts antes de utilizarlos sobre otro destino.

1. Exportar origen: `node --env-file=backend/.env scripts/export-mysql-snapshot.mjs`.
2. Generar candidato desde el inventario: `node scripts/build-postgres-schema.mjs <copia>/schema.json <migracion.sql>`. Crear primero el nombre de migración mediante la CLI oficial.
3. Ensayo local: `node scripts/verify-postgres-snapshot.mjs <copia> <migracion.sql>`.
4. Importar en el proyecto vacío verificado: `node --env-file=backend/.env.supabase scripts/import-supabase-snapshot.mjs <copia> <migracion.sql>`. Rechaza un destino ya inicializado, usa una transacción y no borra datos existentes.
5. Crear la conexión limitada una sola vez: `node --env-file=backend/.env.supabase scripts/configure-supabase-backend.mjs`.
6. Aplicar compatibilidad de búsqueda una vez: `node --env-file=backend/.env.supabase scripts/apply-postgres-search.mjs`. Se verifica antes con el ensayo local admitiendo las dos migraciones como argumentos.
7. Regresión: `node --env-file=backend/.env.supabase scripts/verify-supabase-api.mjs <archivos_real_mysql.mjs>`. Aunque los fixtures conservan su nombre histórico, `DB_DRIVER=postgres` ejecuta PostgreSQL real con la cuenta limitada en un esquema QA separado; no toca `mycar`. Los logs quedan privados. El esquema se elimina únicamente si todo pasa; un fallo lo conserva para diagnóstico.
8. Arranque explícito de PostgreSQL: `npm run api:postgres`. `npm run api` carga el archivo PostgreSQL cuando existe, después de la configuración anterior. `npm run api:mysql` conserva el arranque histórico; no ejecutarlo simultáneamente en el mismo puerto.

## Verificación realizada y cierre pendiente

La regresión pasó con `mycar_backend` en nueve grupos: flujo principal y adicionales, CRM, reportes, agenda, sesiones, recuperación, privacidad, RAG y marketplace. Se corrigieron `query` en el adaptador e intervalos SECOND utilizados por el ensayo de expiración. Después de añadir normalización se repitieron los cuatro grupos afectados: flujo principal, CRM, RAG y marketplace. Un fallo detectado al normalizar asignaciones UPDATE se corrigió limitando la transformación a predicados; prueba de regresión añadida. Todos estos recorridos finales pasan.

Pasan **67 pruebas** (63 existentes y cuatro del compilador SQL); build pasa con el aviso preexistente de tamaño del bundle. El verificador activo comprueba 36 tablas/310 columnas/62 FK/**83 CHECK PostgreSQL**: 60 condiciones de origen y 23 límites de tipos UNSIGNED/booleanos. RLS 36/36. El usuario limitado no puede crear tablas ni leer el historial administrativo de migración.

Comparación final: copia `mysql-2026-12-09T16-57-30-114Z`, 1.482 registros, todos los campos coincidentes antes del cambio a las 10:57 de Costa Rica. Se conservaron cuentas, fotos y datos existentes, incluidos registros QA anteriores; no se crearon vehículos ficticios para llenar el garaje. Un login posterior crea su sesión nueva en PostgreSQL, por lo que el conteo actual puede crecer normalmente.

Revisión en Chrome sobre la API migrada: acceso del propietario con su contraseña existente, restauración de sesión tras recargar, ambos temas, catálogo y detalle de marketplace, precio y foto binaria cargada con anchura real 960 px. El garaje autenticado vacío de esa cuenta se conserva; las tarjetas locales de presentación son un conjunto separado. Los anuncios sintéticos existentes permanecen identificados como QA.

La API local está en el puerto 3009 y Vite en 5173. Se verificó una conexión real del rol limitado en PostgreSQL; Supavisor muestra `application_name=Supavisor` en sus sesiones del servidor. Los tres esquemas QA fallidos de esta tarea se retiraron después de confirmar que solo tenían cuentas `@example.test`. Los ensayos exitosos eliminaron sus propios esquemas temporales.

Evidencia sin secretos ni filas personales: [supabase-migration-2026-12-09.json](evidence/supabase-migration-2026-12-09.json). Seguimiento: [Trello 2.6](https://trello.com/c/Ry63LdMV). Estos resultados no sustituyen una auditoría visual completa ni acreditan correo Microsoft 365 real, manuales aprobados, hardware OBD o despliegue público.

## Recuperación y siguientes operaciones

MySQL conserva exactamente el estado anterior al cambio. Para una recuperación inmediata **antes de escrituras nuevas**: detener la API PostgreSQL y ejecutar `npm run api:mysql`. Las copias privadas contienen esquema, datos tipados, huellas y comparación. El punto Git anterior también se conserva.

**Después de escrituras nuevas en Supabase, MySQL queda desactualizado.** Antes de volver debe exportarse PostgreSQL y reconciliar las nuevas sesiones, registros y cambios; no hay réplica bidireccional ni un cambio de comando que garantice conservarlos. No mantener ambos servidores recibiendo escrituras.

El respaldo alojado, el plan de recuperación con objetivos de tiempo/pérdida y el despliegue público permanecen como trabajo operativo separado. El conector Supabase sigue sin permisos sobre la organización nueva: esta migración se ejecutó por conexión PostgreSQL TLS verificada. No se afirma haber ejecutado los advisors del conector; sí se verificaron directamente privilegios, RLS, relaciones, restricciones y equivalencia de datos.
