# MyCar

MyCar es una aplicación para un taller mecánico y tres roles: propietario, mecánico y administrador. El flujo previsto va del registro del vehículo a la solicitud, presupuesto, aprobación, orden, cierre e historial.

## Estado verificado el 2 de diciembre de 2026

La interfaz React, Vite y TypeScript funciona en local y conserva vehículos y trabajos en el `localStorage` del navegador. Incluye vistas por rol, carrusel de vehículos con foto y especificaciones, solicitudes, presupuestos, checklist, historial y MyCar AI. El servidor Express atiende el chat y una API inicial de identidad; el chat puede conectarse a Gemini mediante variables de entorno. Sin credenciales, ofrece respuestas locales identificadas. El selector de rol es una herramienta de interfaz y **no autentica usuarios**.

La API de identidad usa bcrypt y JWT con cookie `HttpOnly`, `SameSite=Strict`, y requiere MySQL y un secreto configurados localmente. Registro, login, consulta de sesión y logout están conectados a la página. En una sesión de propietario, «Mis vehículos» consulta y registra vehículos en la API; el VIN puede consultar NHTSA vPIC y ofrecer sugerencias editables con fuente. La solicitud de cita usa el catálogo del servidor, reserva el único puesto por 24 horas y requiere confirmación administrativa. El administrador puede registrar servicios, duraciones y precios independientes en CRC y USD. Los demás paneles siguen mostrando datos locales, señalados en la página. Faltan políticas y consentimientos, recuperación de cuenta, empleados, presupuestos/órdenes reales, ocho agentes de backend, tres workflows n8n y lectura OBD-II real. No ingreses datos personales sensibles en los paneles locales.

La migración SQL inicial, el DER y el diccionario ya se probaron en una base MySQL temporal. La interfaz aún no consulta esa base. El código local está publicado en la rama `develop` del repositorio remoto; `main` conserva el README inicial.

## Ejecutar

Requiere Node.js 22.12 o superior.

```powershell
npm ci
npm run dev
```

Abre `http://127.0.0.1:5173/`. El servidor de desarrollo queda activo y muestra cambios de código en vivo.

Para activar la pasarela de chat en otra terminal:

```powershell
Copy-Item backend/.env.example backend/.env
npm run api
```

Configura `GEMINI_API_KEY` y `GEMINI_MODEL` en `backend/.env` si dispones de acceso al proveedor. Para la API de identidad configura `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` y un `JWT_SECRET` aleatorio de al menos 32 caracteres. Nunca subas ese archivo al repositorio. Consulta `GET /api/chat/status` y `GET /api/auth/status` para comprobar la configuración. La API escucha en `127.0.0.1:3009` y Vite redirige `/api` hacia ella.

## Verificar

```powershell
npm test
npm run build
```

El 02/12/2026 pasaron 27 pruebas y la compilación. Se revisó el chat abierto en Chrome a ancho móvil y se corrigió el encabezado tapado por la barra superior. Agenda, catálogo, identidad, titularidad de vehículos y VIN tienen pruebas de API con base o proveedor simulados; el resto del flujo de presupuestos y órdenes todavía se comprueba en memoria. MySQL 8 temporal se probó antes, pero esta sesión no dispone de una base configurada para verificar el recorrido completo en vivo.

## Fuentes y plan

- [Línea de base y trazabilidad](docs/FASE_0_AUDITORIA_2026-11-30.md)
- [Modelo relacional y diccionario](docs/DER_DICCIONARIO.md)
- [Decisiones funcionales](docs/DECISIONES_FUNCIONALES.md)
- [Requisitos MyCar](docs/MYCAR_REQUISITOS.md)
- [Fases y seguimiento](docs/PROMPT_MAESTRO_Y_PLAN_MYCAR.md)
- [Anteproyecto FWD en PDF](docs/MyCar_Anteproyecto_FWD_2026.pdf)
- [Créditos visuales](docs/CREDITOS_VISUALES.md)

El plan distingue interfaz local, trabajo parcial y funciones pendientes. Las decisiones de moneda, impuestos, reprogramación, retención y métricas deben cerrarse antes de afirmar que el flujo del taller está listo para producción. OBD-II es una extensión experimental de solo lectura que necesita un adaptador para datos reales.
