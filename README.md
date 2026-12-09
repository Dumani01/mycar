# MyCar

## Estado vigente · 9 de diciembre de 2026

La aplicación local utiliza **Supabase/PostgreSQL** en la organización y proyecto independientes **MyCar**. Se trasladaron y compararon campo a campo 36 tablas, 310 columnas y 1.482 registros al momento del cambio. MySQL permanece intacto como respaldo. Las cuentas y contraseñas de MyCar se conservan; el servidor mantiene su autenticación y autorización propias.

`npm run api` carga primero `backend/.env` y después, si existe, `backend/.env.postgres`. La segunda configuración contiene el usuario PostgreSQL limitado y nunca se incluye en Git. `npm run api:mysql` conserva el arranque anterior. **Después de escribir datos nuevos en Supabase, volver a MySQL requiere reconciliarlos antes:** no es una réplica automática.

`npm run verify:schema` comprueba el motor activo; `verify:schema:mysql` inspecciona únicamente el respaldo MySQL. Las migraciones PostgreSQL están en `supabase/migrations/`; las migraciones MySQL históricas se conservan en `database/migrations/`. Los ensayos con escrituras deben ejecutarse en un esquema QA independiente, no sobre las cuentas del taller.

Pasan 67 pruebas y build. Nueve recorridos API en PostgreSQL real con usuario limitado, y repetición de los cuatro afectados por búsquedas/acentos. Login del propietario, sesión tras recargar, ambos temas y foto del marketplace revisados en Chrome. No equivale a una auditoría visual completa o a despliegue público.

Procedimiento, evidencias y recuperación: [migración Supabase](docs/MIGRACION_SUPABASE_2026-12-09.md). Los cortes históricos siguientes conservan contexto; sus cifras de MySQL y pendientes técnicos no sustituyen este corte ni los documentos posteriores.

MyCar es una aplicación para un taller mecánico y tres roles: propietario, mecánico y administrador. El flujo previsto va del registro del vehículo a la solicitud, presupuesto, aprobación, orden, cierre e historial.

## Estado verificado el 5 de diciembre de 2026

La interfaz React, Vite y TypeScript funciona en local y conserva vehículos y trabajos en el `localStorage` del navegador. Incluye vistas por rol, carrusel de vehículos con foto y especificaciones, solicitudes, presupuestos, checklist, historial y MyCar AI. El servidor Express atiende el chat y una API inicial de identidad; el chat puede conectarse a Gemini mediante variables de entorno. Sin credenciales, ofrece respuestas locales identificadas. El selector de rol es una herramienta de interfaz y **no autentica usuarios**.

La API usa bcrypt y JWT con cookie `HttpOnly`, `SameSite=Strict`. Registro, login, sesión y logout están conectados a la página. Las cuentas autenticadas disponen de vehículos, registro inicial por placa con datos manuales, consulta VIN NHTSA, citas, catálogo, presupuestos versionados CRC/USD con IVA 13 %, órdenes e historial mediante API. El administrador crea mecánicos y asigna trabajos aprobados; el mecánico registra checklist y observaciones; el administrador autoriza el cierre. La reserva ocupa un puesto por 24 horas y la propuesta tiene vigencia de 15 días. El resumen y otros paneles locales siguen separados de los datos persistentes.

La base local `mycar` tiene 31 tablas, 243 campos, 53 relaciones y 45 CHECK; las migraciones 001–010 están aplicadas. El backend conecta mediante un usuario limitado a esa base y configuración local excluida de Git. La prueba API con MySQL real completó el servicio con dos propietarios y un mecánico y verificó cierre idempotente. El propietario ya puede solicitar cancelación o reprogramación; el administrador decide y se conserva el horario hasta su aprobación. Las sesiones se revocan en SQL al salir o cambiar contraseña; el acceso tiene límites de intentos por proceso. Véase [agenda, sesiones y evidencia](docs/AGENDA_Y_SESIONES_2026-12-05.md). Los trabajos adicionales ya disponen de propuesta separada, decisión del titular y registro del mecánico en las órdenes. El flujo principal fue verificado desde la página hasta SQL en los tres roles; [evidencia](docs/FLUJO_COMPLETO_UI_2026-12-06.md). La recuperación de contraseña está implementada y probada con correo de memoria; falta SMTP externo. Mi cuenta registra solicitudes de privacidad y su respuesta administrativa en SQL. Faltan consentimiento, retención de 12 meses y operaciones efectivas de rectificación/baja, RAG, agentes, n8n, hardware OBD y despliegue. El código completo está publicado tanto en `develop` como en `main`.

El CRM interno está en **Mi taller → CRM · Clientes**, exclusivo del administrador. Los usuarios autenticados pueden enviar y seguir problemas en **Asistencia → Reportar un problema**; el administrador gestiona la bandeja. Véase [alcance, seguridad y evidencia](docs/CRM_Y_REPORTES_2026-12-05.md).

## Ejecutar

Requiere Node.js 22.12 o superior.

```powershell
npm ci
npm run dev
```

Abre `http://127.0.0.1:5173/`. El servidor de desarrollo queda activo y muestra cambios de código en vivo.

Para activar la pasarela de chat en otra terminal:

```powershell
# Solo la primera vez, si backend/.env no existe:
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
npm run api
```

Configura `GEMINI_API_KEY` y `GEMINI_MODEL` en `backend/.env` si dispones de acceso al proveedor. Para la API de identidad configura `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` y un `JWT_SECRET` aleatorio de al menos 32 caracteres. Nunca subas ese archivo al repositorio. Consulta `GET /api/chat/status` y `GET /api/auth/status` para comprobar la configuración. La API escucha en `127.0.0.1:3009` y Vite redirige `/api` hacia ella.

## Verificar

```powershell
npm test
npm run build
```

La última suite ejecutada pasó 53 pruebas y la compilación. El ensayo `npm run verify:recovery` instala 001–010 en MySQL aislado y comprueba el flujo principal, CRM, reportes, cambios de cita, revocación de sesiones, recuperación de contraseña y privacidad; restaura todas las tablas y compara sus filas. `npm run verify:agenda-ui` verifica cambios de cita con propietario y administrador, claro/oscuro y 390/1440 px. Estas pruebas crean registros QA identificables y deben ejecutarse únicamente en desarrollo. No acreditan todas las pantallas ni un despliegue productivo. Evidencia en [agenda y sesiones](docs/AGENDA_Y_SESIONES_2026-12-05.md) y [verificación local histórica](database/VERIFICACION_LOCAL_2026-12-04.md).

## Fuentes y plan

- [Línea de base y trazabilidad](docs/FASE_0_AUDITORIA_2026-11-30.md)
- [Modelo relacional y diccionario](docs/DER_DICCIONARIO.md)
- [Decisiones funcionales](docs/DECISIONES_FUNCIONALES.md)
- [Requisitos MyCar](docs/MYCAR_REQUISITOS.md)
- [Fases y seguimiento](docs/PROMPT_MAESTRO_Y_PLAN_MYCAR.md)
- [Anteproyecto FWD en PDF](docs/MyCar_Anteproyecto_FWD_2026.pdf)
- [Créditos visuales](docs/CREDITOS_VISUALES.md)

El [estado de fases vigente](docs/ESTADO_FASES_2026-12-04.md) distingue código, evidencia y pendientes. La vista OBD-II beta no muestra mediciones reales. El [paquete de documentos](docs/MyCar_Entregables_Disenio_2026-12-04.zip) incluye anteproyecto histórico, mockups actuales y libro de marca; no equivale a una entrega productiva completa.

Recuperación y privacidad: [estado de recuperación](docs/RECUPERACION_ACCESO_2026-12-06.md), [solicitudes persistentes](docs/PRIVACIDAD_2026-12-06.md). `npm run verify:recovery-ui` y `npm run verify:privacy-ui` crean cuentas QA nuevas y verifican ambos temas y tamaños; no acreditan correo externo ni eliminación de datos.
