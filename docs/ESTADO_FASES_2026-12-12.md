# MyCar — estado de fases

Corte: 14 de diciembre de 2026. Este documento separa implementación local, pruebas, preview y operación productiva. Un PASS de QA no cierra la fase completa.

## Estado por fase

| Fase | Estado | Evidencia vigente | Lo que falta |
| --- | --- | --- | --- |
| 0.1 Inventario y trazabilidad | En revisión | 34 requisitos y documentos de trazabilidad | Cotejo final contra todos los anexos del curso |
| 0.2 Decisiones funcionales | Parcial | [Decisiones reconciliadas al 12/12](DECISIONES_FUNCIONALES.md): CRC/USD, IVA 13 %, cita 24 h/un puesto, presupuestos 15 días, adicionales con aprobación, retención desde último cierre y alcance Marketplace | Excepciones/procedimiento de retención y métricas autorizadas; manuales preventivos por versión; fuente autorizada para placa y datos personales registrales |
| 0.3 Baseline | Hecho en su corte | Línea base documentada | No representa el cierre del producto actual |
| 1.1 Identidad y sistema visual | Parcial | Negro/dorado, temas claro/oscuro, navbar actual | Auditoría visual y accesible integral |
| 1.2 Propietario y garaje | Parcial | Vehículos, fotos acreditadas y km en API; VIN vPIC | Manuales preventivos aprobados y consulta registral real |
| 1.3 Mecánico y administrador | Parcial | Paneles de equipo, catálogo, agenda, órdenes y presupuestos conectados | Recorrido visual exhaustivo y accesibilidad por rol |
| 1.4 Chat | Parcial | Interfaz/gateway y restricción automotriz | Configurar proveedor en servidor y validar respuestas reales de producción |
| 2.1 Modelo relacional | Hecho en el alcance migrado | PostgreSQL; 36 tablas, 310 columnas, 62 FK, 83 CHECK; RLS 36/36 | Respaldos alojados y ejercicio RPO/RTO/rollback |
| 2.2 Identidad y permisos | Parcial | bcrypt/JWT, sesiones revocables, autorización de rol/titularidad, recuperación con transporte de prueba | Microsoft 365 autorizado y entrega externa; límites compartidos entre instancias |
| 2.3 Flujo del taller | Verificado en local | Solicitud, cita, versiones de presupuesto, aprobación, órdenes, adicionales, cierre e historial | Repetir evidencia sobre destino público y completar auditoría visual global |
| 2.4 Privacidad/reportes | Parcial | Consentimientos versionados, solicitudes y reportes con revisión/auditoría | Excepciones de retención, borrado automático apagado, operaciones finales de rectificación/baja y auditoría global |
| 2.5 CRM | Implementado localmente | Búsqueda de clientes, prospectos, notas y tareas administrativas | Operación pública y validación integral de roles |
| 2.6 MySQL → Supabase | Hecho localmente | 1.482 registros comparados campo a campo; 9 grupos API QA, rol limitado y RLS | Respaldos alojados, RPO/RTO/rollback; PR aún sin fusionar |
| 3.1 VIN | Hecho en el alcance de vPIC | Consulta externa y persistencia del vehículo | No confundir con consulta registral por placa |
| 3.1.1 Consulta de placa | Parcial | Endpoint protegido; sandbox con datos DEMO; límite de intentos | Consulta real autorizada, comprobar titular/fuente/cobertura y límites del proveedor |
| 3.2 RAG y agentes | Parcial | Biblioteca de fuentes, aprobación, recuperación léxica con cobertura y permisos | Manuales reales aprobados, PDF, evaluación y generación/citas; ocho servicios de agentes independientes no completos |
| 3.3 Chat generativo | Parcial | Gateway y límites temáticos; OpenAI configurado en Preview y llamada mínima local a Responses API con `gpt-6.2-sol` respondió HTTP 200 | Conversación autenticada completa y control de fallos/coste en Preview; entorno Production |
| 3.4 n8n | Parcial | WF-01/02/03 publicados y programados en instancia n8n local; ejecución aislada 3/3 PASS, backend PostgreSQL conectado, endpoint protegido, logs y deduplicación implementados | Ingresar fuentes e intervalos preventivos validados, verificar avisos con datos reales y desplegar n8n persistente con HTTPS |
| 3.5 OBD-II | Beta visual | Pantalla informativa sin lecturas simuladas | Adaptador compatible y prueba física de lectura/conexión |
| 3.6 Hacienda | Parcial | Endpoints y QA local para contribuyentes/tipo de cambio | Revisar sesión administrativa y validar en despliegue público |
| 4.1 Calidad y accesibilidad | Parcial | 77/77 pruebas, TypeScript/build PASS; 10/10 barridos axe de pantallas públicas en dos anchos ([evidencia](ACCESIBILIDAD_PUBLICA_2026-12-14.md)); regresiones del catálogo QA; 9/9 grupos de API Supabase aislados en ejecución previa | Teclado, contraste, zoom/lector, matriz completa por roles, teléfono físico y seguridad productiva/penetración |
| 4.2 Documentación académica | Parcial | Anteproyecto original fechado 30/11 y [versión actualizada 12/12](entregables/MyCar_Anteproyecto_FWD_2026-12-12.pdf) con nueve historias y cronograma con estado; [cotejo FWD](COTEJO_GUIA_FWD_2026-12-12.md); [matriz inicial RF/RNF](MATRIZ_TRAZABILIDAD_EVIDENCIA_2026-12-12.md); [diccionario PostgreSQL](DER_DICCIONARIO_POSTGRESQL_2026-12-12.md) | Evidencias reproducibles por criterio; mockups completos por rol, agente, integración y móvil; inspección visual de cardinalidades del DER y revisión completa del libro de marca |
| 4.2.1 Gobernanza de IA y datos | Documentada; pendiente de calificación | [Governance Pack](gobernanza/README.md): inventario, tres ADR, registro de riesgos y reglas en `AGENTS.md` | Validación académica y cierre con evidencia de los riesgos operativos abiertos |
| 4.3 Despliegue | Parcial | [Preview `cc1df64`](https://mycar-a33v71bzo-dumani.vercel.app/) Ready: ruta interna inexistente abre el 404 de MyCar con ilustración y botón; `/api/health` devuelve `database: connected`. La CSP permite el recurso visual 404. Quince variables Secret limitadas a `feat/supabase-migration`; `/api/chat/status` se verificó configurado en el Preview anterior. [Respaldo manual preparado](RESPALDO_SUPABASE_2026-12-14.md): Supabase Free no incluye backups automáticos; no se ejecutó por falta de herramientas PostgreSQL. | Respuesta IA autenticada y recorrido por roles; producción HTTPS, respaldo real, restauración y rollback ensayado |
| 4.4 Paquete de entrega | Hecho, 3/3 criterios | Versión 0.3.0 y fuentes/créditos identificados; ZIP del corte actual extraído en carpeta temporal limpia; manifiesto de 374 entradas verificado y ZIP íntegro de 375 miembros; `npm ci`, 74/74 pruebas, TypeScript y build reproducidos | Mantener el SHA-256 externo al ZIP cuando se regenere; advertencia no bloqueante de bundle grande |
| 5.1 Marketplace | Funciona localmente | Borrador, fotos propias, vista previa, estados y dos temas | Moderación/denuncias, conservación y publicación pública |

## Verificación del corte

- Supabase QA: 9/9 grupos PASS en esquema aislado y limpiado tras éxito; no se escribió ni migró el esquema productivo durante ese ensayo.
- `npm test`: 77/77 PASS en el corte actual.
- `npx tsc --noEmit`: PASS.
- `npm run build`: PASS, con advertencia de bundle JavaScript de 579.25 kB sin comprimir (175.89 kB gzip).
- La prueba de QA no acredita acceso externo al Registro Nacional, al correo Microsoft 365, a n8n ni a hardware OBD.

## Estado GitHub y operación

Rama `feat/supabase-migration`; PR [#3](https://github.com/Dumani01/mycar/pull/3), descripción detallada, 2/2 checks aprobados, abierto y sin fusionar. GitHub reporta el preview de la rama como Ready. Esa vista no equivale a producción. No se inició despliegue productivo ni se probaron backups/restauración o rollback en hosting.

El ZIP fuente está en `docs/entregables/MyCar_Codigo_Fuente_2026-12-14.zip`; el hash vigente queda en su archivo `.zip.sha256`. El CRC del ZIP y las 374 entradas de `MANIFEST.sha256` se cotejaron; los 374 hashes coinciden. Desde una extracción temporal limpia pasaron `npm ci`, `npm test` (74/74), TypeScript y `npm run build`. No se incluyeron secretos, `node_modules`, carpetas privadas ni bundles generados.

## Prioridad para la entrega del lunes 14/12

1. Completar los campos faltantes del anteproyecto y revisar visualmente la legibilidad/cardinalidades del DER; usar el cotejo oficial para comprobarlos.
2. Completar la matriz visual de evidencia por rol, pantalla y móvil; distinguir capturas de recorridos efectivamente probados.
3. Revisar el PR #3 y decidir si se fusiona; permanece listo, abierto y sin fusionar.
4. Mantener producción como pendiente hasta configurar y revisar las variables, validar el flujo público y ensayar backup/restauración/rollback.
5. Presentar n8n como parcial (tres exportaciones con ejecución local aislada, sin ejecución productiva), y los ocho agentes generativos y la consulta registral real según su evidencia verificable.

## Fuentes

Trello MyCar: https://trello.com/b/SjD3GAOY/mycar. Guía oficial cotejada: [COTEJO_GUIA_FWD_2026-12-12.md](COTEJO_GUIA_FWD_2026-12-12.md). Revisión migración: [MIGRACION_SUPABASE_2026-12-09.md](MIGRACION_SUPABASE_2026-12-09.md). Documento académico base y entregables en `docs/entregables/`.
