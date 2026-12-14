# MyCar

Sistema web para el flujo de un taller mecánico: vehículos, agenda, presupuestos, órdenes, historial, privacidad y marketplace de vehículos.

## Estado de entrega — 12 de diciembre de 2026

La rama de trabajo actual es `feat/supabase-migration`. GitHub PR [#3](https://github.com/Dumani01/mycar/pull/3) está abierto, con 2/2 comprobaciones aprobadas; todavía no está fusionado a `main`.

El backend activo de esta rama se conecta a Supabase PostgreSQL mediante `backend/.env.postgres` y un usuario de aplicación con privilegios limitados. La migración preservó 36 tablas y 1.482 registros comparados campo por campo al corte de migración. El esquema usa RLS en 36/36 tablas. MySQL se conserva como respaldo histórico, sin réplica de las escrituras posteriores.

Verificaciones reportadas el 12/12: 9/9 grupos de integración API contra un esquema QA aislado, `npm test` 73/73, `npx tsc --noEmit` PASS y `npm run build` PASS. El build mantiene una advertencia de tamaño de bundle (579 kB sin comprimir). El esquema productivo `mycar` no fue usado por esas pruebas.

Vercel ejecutó una vista previa automáticamente al abrir el PR: [mycar-gamma.vercel.app](https://mycar-gamma.vercel.app/). Esto no es un despliegue de producción ni acredita la configuración completa de secretos, backups, recuperación o rollback.

## Requisitos

- Node.js 24.x (el `package.json` declara esta versión).
- npm.
- Para ejecutar la interfaz sola, no se requiere conexión de base de datos.
- Para API autenticada, se necesita configurar en privado `backend/.env` y `backend/.env.postgres` usando las plantillas versionadas. No compartas ni subas contraseñas, JWT, tokens ni respuestas con datos personales.

## Instalar y ejecutar la interfaz

```powershell
npm ci
npm run dev
```

Vite sirve la app en `http://127.0.0.1:5173/`.

## Ejecutar la API local

1. Copia `backend/.env.example` como `backend/.env`.
2. Copia `backend/.env.postgres.example` como `backend/.env.postgres`.
3. Completa los secretos y datos de conexión localmente. No los pegues en el chat ni en Trello.
4. Arranca la API en una terminal:

```powershell
npm run api
```

5. En otra terminal, arranca Vite con `npm run dev`.

La API escucha en `127.0.0.1:3009`; el proxy de Vite redirige las rutas `/api`. `npm run api:mysql` es una ruta histórica de recuperación y no debe recibir nuevas escrituras después de una restauración sin reconciliar primero los datos de Supabase.

## Verificar cambios

```powershell
npm test
npx tsc --noEmit
npm run build
```

Las pruebas de integración que escriben en PostgreSQL deben usar el runner aislado `scripts/verify-supabase-api.mjs`, con credenciales privadas de QA. No apuntes pruebas destructivas al esquema `mycar` ni uses datos reales como fixtures.

## Documentación

- [Estado de fases al 12/12](docs/ESTADO_FASES_2026-12-12.md)
- [Plan de entrega del lunes](docs/ENTREGA_LUNES_2026-12-14.md)
- [Cotejo de la guía oficial FWD](docs/COTEJO_GUIA_FWD_2026-12-12.md)
- [Migración Supabase y recuperación](docs/MIGRACION_SUPABASE_2026-12-09.md)
- [Requisitos y trazabilidad](docs/MYCAR_REQUISITOS.md), [DER](docs/diagrams/MyCar-ER.drawio), [diccionario PostgreSQL actual](docs/DER_DICCIONARIO_POSTGRESQL_2026-12-12.md) y [detalle histórico MySQL](docs/DER_DICCIONARIO.md)
- [RAG: alcance y pendientes](docs/RAG_BASE_2026-12-07.md)
- [Marketplace: alcance y pendientes](docs/MARKETPLACE_2026-12-07.md)
- [Recuperación de cuenta](docs/RECUPERACION_ACCESO_2026-12-06.md), [privacidad](docs/PRIVACIDAD_2026-12-06.md)
- Anteproyecto, mockups y libro de marca: `docs/entregables/`.

## Límites conocidos del producto

- La API de placas se probó contra sandbox con datos de demostración; no se acredita recuperación real del nombre del titular ni cobertura equivalente a PlacaCR.
- El RAG tiene biblioteca y búsqueda léxica; no hay manuales reales aprobados ni generación con citas verificada.
- La interfaz OBD-II es una visión beta sin lecturas de hardware.
- n8n y sus tres workflows están publicados en la instancia local dedicada; la operación pública persistente requiere desplegar n8n con HTTPS.
- El marketplace funciona en local, pero moderación y despliegue público siguen pendientes.
- Accesibilidad integral, uso en teléfono físico y prueba de penetración no están cerrados.

La matriz de evidencia y las limitaciones se mantienen explícitas en Trello y en los documentos de estado. No se deben presentar interfaces, previews ni datos de QA como operaciones reales.
