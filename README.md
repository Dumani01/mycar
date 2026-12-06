# MyCar

MyCar es una aplicación para un taller mecánico y tres roles: propietario, mecánico y administrador. El flujo previsto va del registro del vehículo a la solicitud, presupuesto, aprobación, orden, cierre e historial.

## Estado verificado el 5 de diciembre de 2026

La interfaz React, Vite y TypeScript funciona en local y conserva vehículos y trabajos en el `localStorage` del navegador. Incluye vistas por rol, carrusel de vehículos con foto y especificaciones, solicitudes, presupuestos, checklist, historial y MyCar AI. El servidor Express atiende el chat y una API inicial de identidad; el chat puede conectarse a Gemini mediante variables de entorno. Sin credenciales, ofrece respuestas locales identificadas. El selector de rol es una herramienta de interfaz y **no autentica usuarios**.

La API usa bcrypt y JWT con cookie `HttpOnly`, `SameSite=Strict`. Registro, login, sesión y logout están conectados a la página. Las cuentas autenticadas disponen de vehículos, registro inicial por placa con datos manuales, consulta VIN NHTSA, citas, catálogo, presupuestos versionados CRC/USD con IVA 13 %, órdenes e historial mediante API. El administrador crea mecánicos y asigna trabajos aprobados; el mecánico registra checklist y observaciones; el administrador autoriza el cierre. La reserva ocupa un puesto por 24 horas y la propuesta tiene vigencia de 15 días. El resumen y otros paneles locales siguen separados de los datos persistentes.

La base local `mycar` tiene 27 tablas, 197 campos y 41 relaciones; las migraciones 001–006 están aplicadas. El backend ya conecta mediante un usuario limitado a esa base y configuración local excluida de Git. La prueba API con MySQL real completó el servicio con dos propietarios y un mecánico y verificó cierre idempotente. No acredita todavía una revisión visual completa de todas las pantallas. Faltan recuperación de cuenta, suplementos de trabajo adicional, cancelación/reprogramación, privacidad y retención de 12 meses implementada, agentes, n8n, hardware OBD y despliegue. El código completo está publicado tanto en `develop` como en `main`.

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
Copy-Item backend/.env.example backend/.env
npm run api
```

Configura `GEMINI_API_KEY` y `GEMINI_MODEL` en `backend/.env` si dispones de acceso al proveedor. Para la API de identidad configura `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME` y un `JWT_SECRET` aleatorio de al menos 32 caracteres. Nunca subas ese archivo al repositorio. Consulta `GET /api/chat/status` y `GET /api/auth/status` para comprobar la configuración. La API escucha en `127.0.0.1:3009` y Vite redirige `/api` hacia ella.

## Verificar

```powershell
npm test
npm run build
```

La última suite ejecutada pasó 35 pruebas y la compilación. El 04/12/2026 también pasó `node --env-file=backend/.env database/tests/api_real_mysql.mjs`: credenciales inválidas, titularidad cruzada, reserva, presupuesto, aprobación, asignación, ejecución y cierre sobre MySQL real. Esta prueba crea registros QA identificables y debe ejecutarse únicamente en una base de desarrollo. Evidencia en [verificación local](database/VERIFICACION_LOCAL_2026-12-04.md).

## Fuentes y plan

- [Línea de base y trazabilidad](docs/FASE_0_AUDITORIA_2026-11-30.md)
- [Modelo relacional y diccionario](docs/DER_DICCIONARIO.md)
- [Decisiones funcionales](docs/DECISIONES_FUNCIONALES.md)
- [Requisitos MyCar](docs/MYCAR_REQUISITOS.md)
- [Fases y seguimiento](docs/PROMPT_MAESTRO_Y_PLAN_MYCAR.md)
- [Anteproyecto FWD en PDF](docs/MyCar_Anteproyecto_FWD_2026.pdf)
- [Créditos visuales](docs/CREDITOS_VISUALES.md)

El [estado de fases vigente](docs/ESTADO_FASES_2026-12-04.md) distingue código, evidencia y pendientes. La vista OBD-II beta no muestra mediciones reales. El [paquete de documentos](docs/MyCar_Entregables_Disenio_2026-12-04.zip) incluye anteproyecto histórico, mockups actuales y libro de marca; no equivale a una entrega productiva completa.
