# MyCar — prompt maestro y plan de control

> **Documento histórico.** El plan ejecutable vigente desde el 2 de diciembre de 2026 es [`PROMPT_MAESTRO_EJECUCION_2026-12-02.md`](PROMPT_MAESTRO_EJECUCION_2026-12-02.md). Este archivo conserva decisiones y enlaces anteriores, incluidos pendientes que ya se resolvieron (video del jefe de curso y referencia visual).

Actualizado: 30 de noviembre de 2026. Estado basado en inspección del checkout local, guías FWD, `docs/FASE_0_AUDITORIA_2026-11-30.md`, código, compilación y pruebas. Los documentos de estado antiguos pueden describir variantes de interfaz ya sustituidas.

## Prompt maestro para continuar el proyecto

> Eres el colaborador técnico y de producto de MyCar. Trabaja en español, inspecciona el código y los documentos actuales antes de afirmar avances. MyCar gestiona la relación entre propietarios de vehículos y un único taller, con tres roles: propietario, mecánico y administrador. El flujo central comprende vehículo → solicitud/cita → confirmación → presupuesto → aprobación → orden asignada → checklist y observaciones → cierre → historial y notificación.
>
> La base actual es React, Vite y TypeScript, con datos locales en el navegador. Hay un servidor Express dedicado al chat. Conserva la paleta aprobada: fondo #09090b, superficies #101013 y #17171b, acento #e3af35, tipografía del sistema, propietario sencillo y vistas operativas para mecánico y administrador. El saludo actual es “Hola, Dumani”. La navegación superior usa Navbar2; las tarjetas conservan reflejo solo en el borde; el carrusel de vehículos cambia imagen y especificaciones; el footer PrismSilk ocupa todo el ancho y no muestra textos; el botón inferior dice “MyCar AI”. En el footer el cursor es normal. Las fotos de referencia deben mostrar autor, fuente y licencia. El logo conceptual solicitado no utiliza una “M”; no lo des por integrado sin comprobarlo.
>
> Distingue claramente interfaz local de funcionalidad de producción. No afirmes que existen autenticación real, base SQL, servicios de los ocho agentes, workflows n8n, VIN conectado, hardware OBD-II o despliegue público sin evidencia. El chat tiene orientación automotriz local y una pasarela Gemini configurable; una conexión con proveedor real debe probarse con credenciales propias del entorno, nunca incluidas en código o documentación. OBD-II es experimental y de solo lectura.
>
> Usa la matriz RF-01 a RF-23 y RNF-01 a RNF-11 de `docs/MYCAR_REQUISITOS.md` como inventario de alcance documental, sujeto a contraste con las guías oficiales FWD y el video del jefe de curso. No conviertas propuestas históricas en aprobación vigente. Al empezar cada subfase, revisa archivos, pruebas, estado visual y datos reales. Al cerrarla, registra evidencia, limitaciones y siguiente dependencia. Conserva datos del usuario en localStorage y no los borres para probar. No marques una tarea como hecha solo por existir un botón o mockup.
>
> Entrega una aplicación con permisos de servidor, persistencia y trazabilidad real, además de la documentación académica y el paquete de migración verificable. Trabaja según las fases de este archivo; actualiza su estado y el tablero MyCar de Trello cuando esté conectado.

## Leyenda de seguimiento

- **Interfaz local:** visible y navegable con persistencia en el navegador; no implica backend productivo.
- **Parcial:** parte implementada o probada con simulaciones; falta criterio completo.
- **Pendiente:** no hay evidencia suficiente de implementación.
- **Por validar:** hace falta fuente oficial, decisión de producto o prueba.
- Cada tarjeta en Trello debe contener ID de fase, objetivo, criterios de cierre, dependencia, evidencia y enlace al archivo relevante. Mover a Hecho solo tras verificar esos criterios.

## Fase 0 — Fuentes, alcance y decisiones

### 0.1 Inventario y trazabilidad — Parcial
Las dos guías oficiales FWD, los documentos de continuidad y el código ya se contrastaron en `docs/FASE_0_AUDITORIA_2026-11-30.md`. El video correcto de la conversación con el jefe de curso aún no se ha recibido; el archivo del 29/11 disponible no corresponde a esa conversación. También falta recuperar o rehacer todos los mockups originales. **Cierre:** matriz actualizada con fuente y estado de cada requisito, sin archivos supuestos.

### 0.2 Decisiones funcionales — Parcial
Bernny confirmó CRC y USD con IVA del 13 % el 30/11. Las reglas y asuntos abiertos están en `docs/DECISIONES_FUNCIONALES.md`. Falta definir reprogramación, cancelación, rechazo y versiones; conversión, vigencia, duración, disponibilidad, métricas y retención. **Cierre:** decisiones aprobadas con ejemplos y casos límite.

### 0.3 Estado del repositorio y baseline — Completa para la versión local del 30/11
`npm run build` y 17 pruebas pasaron. La UI se verificó a 390 y 1440 px sin desbordamiento; el carrusel actualiza vehículo, fotografía y datos juntos. La carpeta local quedó vinculada a `Dumani01/mycar` en una rama `develop` que parte de `origin/main`. Evidencia y prioridades en `docs/FASE_0_AUDITORIA_2026-11-30.md`. La publicación en GitHub se verifica por separado; un nuevo incremento requiere nueva línea de base.

## Fase 1 — Interfaz y experiencia

### 1.1 Identidad y sistema visual — Interfaz local
Tema negro/dorado compartido, tipografía del sistema, Navbar2 y fondo de página. Revisar contraste, foco, movimiento reducido y consistencia de estados. **Cierre:** capturas y revisión en anchos móvil/escritorio; logo sin “M” solo cuando exista asset final integrado.

### 1.2 Propietario y garaje — Interfaz local
Resumen simple, carrusel, foto y datos por vehículo, alta/edición, kilometraje declarado, cita, presupuesto e historial. Mantener fuentes/licencias de fotos y diferenciar foto de referencia de la unidad real. **Cierre:** cambiar entre dos vehículos verifica simultáneamente foto y especificaciones; acciones y errores funcionan.

### 1.3 Mecánico y administrador — Interfaz local
Paneles operativos, solicitudes, catálogo, presupuestos, órdenes, checklist, cierre, reportes y bitácora. **Cierre:** navegación y recorrido completo verificados en móvil y escritorio; estados vacío/error/permisos cubiertos.

### 1.4 Chat y efectos — Parcial
MyCar AI para consultas automotrices, campo con HandoffBeam, micrófono solo si el navegador lo soporta, botón inferior dorado, bordes reflectantes sin brillo interior y footer PrismSilk sin textos. **Cierre:** flujo de chat, límites temáticos, teclado y estados de conexión comprobados; cursor normal sobre footer.

## Fase 2 — Datos y seguridad del taller

### 2.1 Modelo relacional — Parcial
La migración MySQL 8 de 24 tablas, el DER y el diccionario de 163 campos ya existen. Se probó creación en base vacía, CRC/USD, IVA 13 %, claves foráneas, versión única y rollback de presupuesto con partidas. Falta conectar el servidor y probar transacciones de negocio, autorización y cierre de orden; por ello la subfase sigue parcial. Véanse `database/README.md` y `docs/DER_DICCIONARIO.md`. RF-04–15; RNF-03.

### 2.2 Identidad y permisos — Parcial
Registro de propietario, login bcrypt/JWT, cookie HttpOnly, roles/titularidad, alta de mecánicos por administrador y sesiones SQL revocables conectados a la interfaz. Recuperación implementada con hash de token, 20 minutos, uso único, revocación de sesiones y transporte SMTP configurable. API/MySQL y cuatro recorridos de recuperación con correo de memoria PASS; 53 pruebas y build PASS. Falta recepción por SMTP externo y gestión completa del perfil/personal. Ver RECUPERACION_ACCESO_2026-12-06.md. Políticas y consentimientos siguen en 2.4. **Cierre:** pruebas negativas de acceso cruzado y credenciales; sesión segura en todo el recorrido, sin atribuir entrega externa a pruebas de memoria. RF-01–03; RNF-01–02.

### 2.3 API del flujo principal — Hecho en local (6/12/2026)
El flujo vehículo → solicitud → confirmación → presupuesto de catálogo → decisión del titular → asignación → ejecución → cierre e historial está conectado a API/MySQL. La prueba workshop1796607142384 completa cuatro recorridos desde UI, con rechazo y v2, CRC/USD, ambos temas y 390/1440 px; verifica aislamiento del segundo propietario, nuevo login e historial único. Agenda y adicionales tienen evidencia adicional. Esquema y autorización necesarios disponibles; recuperación por correo sigue pendiente en 2.2. Alcance y límites: FLUJO_COMPLETO_UI_2026-12-06.md. No acredita despliegue ni accesibilidad integral. RF-04–15 en el alcance del flujo.

### 2.4 Privacidad, auditoría y reportes — Parcial
Reportes privados de problemas implementados. Solicitudes de acceso, rectificación y baja persistentes con revisión administrativa, respuesta, auditoría y contadores SQL: API/MySQL y cuatro recorridos UI PASS; migración 010 aplicada y restauración 001–010 probada. No modifica perfiles ni borra datos al registrar una resolución. Faltan políticas/consentimientos, excepciones y procedimiento de retención (inicio confirmado: cierre del último servicio), aplicación efectiva de solicitudes e indicadores globales. Ver PRIVACIDAD_2026-12-06.md. **Cierre:** permisos, conservación y cálculos documentados y probados. RF-21–22; RNF-11.

## Fase 3 — Integraciones y automatización

### 3.1 Consulta VIN NHTSA — Hecho en local (6/12/2026)
Consulta real a vPIC y cuatro recorridos autenticados en 390/1440, claro/oscuro, con respuesta válida/vacía/fallo/timeout, correcciones y persistencia SQL. Las consultas tardías se cancelan al editar o cerrar; no sobrescriben correcciones. Fuente y fecha visibles, campos editables. No acredita placa registral ni versión, mercado o manuales. Evidencia: VIN_UI_2026-12-06.md. RF-06; RNF-06.

### 3.2 Ocho agentes de IA — Pendiente
Implementar AG-01 mantenimiento, AG-02 clasificación, AG-03 presupuestos, AG-04 resumen, AG-05 asistente automotriz, AG-06 planificación, AG-07 análisis y AG-08 auditoría documental. Definir entradas, salidas, permisos, fuentes y registro por agente. **Cierre:** pruebas con datos autorizados, fallos y revisión humana donde corresponda. RF-17.

### 3.3 Chat generativo — Parcial
Pasarela Express y restricción temática presentes; falta configurar y probar proveedor real. **Cierre:** respuesta real observada, errores/timeout verificados y secretos fuera del cliente.

### 3.4 n8n — Pendiente
WF-01 recordatorios preventivos; WF-02 nuevas solicitudes; WF-03 servicios finalizados. Webhooks protegidos y deduplicación. **Cierre:** ejecuciones y logs comprobados ante reintentos. RF-18–20.

### 3.5 OBD-II experimental — Pendiente
Diseñar compatibilidad de adaptador/lector y conexión real de solo lectura, procedencia de lecturas y ausencia de comandos de borrado o actuación. **Cierre:** evidencia con hardware compatible; sin hardware, estado “sin conexión”. RF-23.

## Fase 4 — Calidad, entrega FWD y operación

### 4.1 Pruebas y accesibilidad — Parcial
Actualizar pruebas unitarias, API/permisos, transiciones, integración, teclado, móvil, reducción de movimiento y ausencia de desbordes. **Cierre:** resultados reproducibles y defectos críticos resueltos. RNF-04–08.

### 4.2 Documentación académica — Parcial
El anteproyecto Word y PDF ya existe y tiene portada con los datos del estudiante, profesor y entrega del 30/11. Las guías FWD se revisaron. Faltan mockups completos, libro de marca final, plan de producción actualizado, DER, diccionario, arquitectura y evidencias. **Cierre:** cotejo punto a punto contra guías oficiales.

### 4.3 Despliegue — Pendiente
HTTPS público para frontend/backend, migraciones, backups y restauración, logs y reversión. **Cierre:** URL operativa y ensayos de recuperación y rollback. RNF-09–10.

### 4.4 ZIP de migración — Pendiente
Empaquetar solo archivos disponibles, mockups originales si se reciben, código, contexto, instrucciones reproducibles, créditos y manifiesto de integridad. **Cierre:** ZIP creado, abierto y hashes verificados; sin secretos ni cifras inventadas.

## Dependencias y evidencias para las tarjetas

El orden de esta tabla es una propuesta de trabajo. Se puede avanzar en paralelo en las filas con entradas disponibles. «Evidencia de cierre» indica qué guardar al terminar cada subfase.

| ID | Qué hace falta para avanzar | Evidencia de cierre |
| --- | --- | --- |
| 0.1 | Documentos de continuidad, requisitos y acceso a fuentes FWD | Inventario con versión y procedencia, discrepancias resueltas y fuentes por recuperar |
| 0.2 | Matriz inicial de 0.1 y decisiones del taller o del curso | Tabla de transiciones permitidas, responsables y ejemplos de aprobación, rechazo y reprogramación |
| 0.3 | Checkout y dependencias de la app | Versión revisada, resultados de compilación y pruebas, recorrido por rol y defectos priorizados |
| 1.1 | Paleta aprobada y pantallas identificadas en 0.3 | Capturas escritorio/móvil, prueba de foco y registro de aprobación de la marca |
| 1.2 | Vehículos de prueba y reglas de propiedad | Recorrido con dos vehículos en un perfil de prueba, créditos y validación de kilometraje |
| 1.3 | Reglas de 0.2 y una orden de prueba | Registro de solicitud, decisión, asignación y cierre con los roles correspondientes |
| 1.4 | Chat local y estados de conexión definidos | Pruebas de envío, rechazo de temas ajenos, teclado y alternativa visual sin WebGL |
| 2.1 | Entidades de 0.1 y reglas de 0.2 | DER, diccionario a 3FN y migración reproducida en base vacía |
| 2.2 | Modelo de usuarios y vehículos de 2.1 | Registro de propietario, contraseña protegida con bcrypt, JWT con expiración y pruebas de rol y titularidad en servidor |
| 2.3 | Esquema y autorización de 2.1–2.2 | Recorrido desde el frontend hasta SQL con reapertura de sesión, cálculo del presupuesto en servidor y cierre repetido sin duplicados |
| 2.4 | Decisiones de retención de 0.2 e historial de 2.3 | Solicitud de rectificación o baja trazable e indicador reproducible con datos de prueba |
| 3.1 | Formulario de alta y endpoint de vehículos | Consulta real a vPIC, prueba de fallo y alta manual que conserva correcciones |
| 3.2 | Alcance de cada agente y consultas autorizadas al taller | Ficha y prueba por cada uno de AG-01 a AG-08 con entrada, salida, permiso y registro de ejecución |
| 3.3 | Gateway, modelo configurado e ingreso seguro de credenciales en el servidor | Consulta automotriz con respuesta real, error controlado y prueba de dominio temático |
| 3.4 | Eventos persistidos de 2.3 y entorno n8n | Tres workflows exportados en JSON, ejecución de cada uno y evidencia de deduplicación al reintentar |
| 3.5 | Adaptador compatible y acceso al vehículo para probar | Lectura con unidad, procedencia y marca temporal, y estado correcto al desconectar |
| 4.1 | Incremento que se va a entregar y criterios RF/RNF de ese incremento | Matriz de resultados por rol, casos fallidos resueltos o documentados y revisión de teclado/móvil |
| 4.2 | Fuentes FWD y evidencias acumuladas de las fases anteriores | Anteproyecto y plan de producción cotejados contra las guías, con anexos localizables |
| 4.3 | Servicios principales probados, hosting y base de datos disponibles | Flujo probado en la URL pública, evidencia de restauración y procedimiento de reversión ensayado |
| 4.4 | Versión identificada del proyecto, fuentes recuperadas y créditos | Archivo extraído en una carpeta limpia, manifiesto cotejado y pasos de arranque reproducidos |

### Entregables académicos y fechas por confirmar

El contexto original atribuye estos puntos a FWD. La subfase 0.1 debe contrastarlos con las guías y las indicaciones del docente. Los hitos históricos son el **3 y el 9 de diciembre de 2026** para avances y el **15 de diciembre de 2026** para la exposición. Las fechas de cada tarjeta se asignarán según el calendario confirmado.

- **Anteproyecto (4.2).** Portada e índice, introducción, objetivo general y 3–6 específicos, módulos y roles, requisitos numerados, historias con aceptación y estimación, y cronograma por bloque vinculado a RF/HU.
- **Diseño y marca (1.1 y 4.2).** Mockups de acceso, paneles, módulos, IA, privacidad y baja. Incluir variantes del logo sin M, retícula, área de protección, tamaños mínimos, colores, tipografía, iconografía, fotografía, tono y ejemplos de aplicación.
- **Plan de producción (4.2 y 4.3).** Cubrir los 18 apartados registrados en la sección 4 de `docs/CONTEXTO_MAESTRO_MYCAR.md`. Contrastar dos opciones por componente, justificar los proveedores y sus costos, y documentar entorno, despliegue, respaldo, restauración, monitoreo y pruebas públicas.
- **Historial de desarrollo (0.3 y 4.3).** Contrastar con FWD el uso de GitHub, ramas y revisiones. Vincular al entregable los commits o PR que existan. Para privacidad, confirmar el tratamiento exigido en el curso para Costa Rica y su aplicación en 2.4.
- **Paquete de continuidad (4.4).** En la carpeta de entregas ya existen ZIP de interfaz v0.1, v0.2 y v0.3. Falta validar un paquete que incluya el estado actual y este plan. Indicar qué materiales originales están pendientes y llevar el registro literal de chats por separado si se necesita.

## Orden sugerido en Trello

Listas: **00 Fuentes y decisiones**, **01 Interfaz**, **02 Datos y seguridad**, **03 Integraciones**, **04 Calidad y entrega**, **En curso**, **En revisión**, **Hecho**. Crear una tarjeta por subfase (0.1–4.4) con descripción, checklist de cierre, estado inicial y dependencia. La lista de fase identifica el área; “En curso”, “En revisión” y “Hecho” registran avance. Evitar duplicar tarjetas existentes; revisar el tablero antes de escribir.

## Tablero creado y verificado

El tablero MyCar quedó organizado el 29 de noviembre de 2026. Se crearon ocho listas, una tarjeta guía y veinte tarjetas de subfase. Tras recargar Trello, se comprobaron las descripciones, el estado inicial, las dependencias y los tres elementos de checklist de cada subfase.

[Abre el tablero MyCar](https://trello.com/b/SjD3GAOY/mycar).

Las listas siguen el orden 00 Fuentes y decisiones, 01 Interfaz, 02 Datos y seguridad, 03 Integraciones, 04 Calidad y entrega, En curso, En revisión y Hecho.

Los checklists comienzan pendientes para registrar el cierre de cada subfase con evidencia. El estado de implementación alcanzado figura dentro de la descripción. Los vencimientos de las tarjetas quedan por fijar cuando se confirme el calendario FWD.

| Tarjeta | Enlace |
| --- | --- |
| Guía del proyecto · Prompt maestro MyCar | [Abrir tarjeta](https://trello.com/c/nDuqqZTy/1-gu%C3%ADa-del-proyecto-prompt-maestro-mycar) |
| 0.1 · Inventario y trazabilidad | [Abrir tarjeta](https://trello.com/c/BHMbrAG4/2-01-inventario-y-trazabilidad) |
| 0.2 · Decisiones funcionales | [Abrir tarjeta](https://trello.com/c/PswgasHe/3-02-decisiones-funcionales) |
| 0.3 · Estado del repositorio y baseline | [Abrir tarjeta](https://trello.com/c/BP9Kep75/4-03-estado-del-repositorio-y-baseline) |
| 1.1 · Identidad y sistema visual | [Abrir tarjeta](https://trello.com/c/hnZ7xwf6/5-11-identidad-y-sistema-visual) |
| 1.2 · Propietario y garaje | [Abrir tarjeta](https://trello.com/c/xhERgzD6/7-12-propietario-y-garaje) |
| 1.3 · Mecánico y administrador | [Abrir tarjeta](https://trello.com/c/9pIG7ahW/8-13-mec%C3%A1nico-y-administrador) |
| 1.4 · Chat y efectos | [Abrir tarjeta](https://trello.com/c/v23dZADZ/6-14-chat-y-efectos) |
| 2.1 · Modelo relacional | [Abrir tarjeta](https://trello.com/c/M8J72oI7/9-21-modelo-relacional) |
| 2.2 · Identidad y permisos | [Abrir tarjeta](https://trello.com/c/suV2Djev/12-22-identidad-y-permisos) |
| 2.3 · API del flujo principal | [Abrir tarjeta](https://trello.com/c/ioaHh6iJ/10-23-api-del-flujo-principal) |
| 2.4 · Privacidad, auditoría y reportes | [Abrir tarjeta](https://trello.com/c/29jF0dTh/11-24-privacidad-auditor%C3%ADa-y-reportes) |
| 3.1 · VIN NHTSA | [Abrir tarjeta](https://trello.com/c/K1QuY9As/13-31-vin-nhtsa) |
| 3.2 · Ocho agentes de IA | [Abrir tarjeta](https://trello.com/c/VYdjX85p/14-32-ocho-agentes-de-ia) |
| 3.3 · Chat generativo | [Abrir tarjeta](https://trello.com/c/Wyr8Mws2/15-33-chat-generativo) |
| 3.4 · n8n | [Abrir tarjeta](https://trello.com/c/bQWG3GQ8/16-34-n8n) |
| 3.5 · OBD-II experimental | [Abrir tarjeta](https://trello.com/c/rkBogvG4/17-35-obd-ii-experimental) |
| 4.1 · Pruebas y accesibilidad | [Abrir tarjeta](https://trello.com/c/WneNoQYd/18-41-pruebas-y-accesibilidad) |
| 4.2 · Documentación académica | [Abrir tarjeta](https://trello.com/c/tmLl5Tg5/19-42-documentaci%C3%B3n-acad%C3%A9mica) |
| 4.3 · Despliegue | [Abrir tarjeta](https://trello.com/c/qpjFcUWb/20-43-despliegue) |
| 4.4 · ZIP de migración | [Abrir tarjeta](https://trello.com/c/DDXsw5jG/21-44-zip-de-migraci%C3%B3n) |

## Próxima acción verificable

Comenzar con 0.1 y 0.3 y registrar en sus tarjetas la evidencia que se recupere. Resolver las decisiones de 0.2 antes de cerrar el esquema de datos y la API definitivos. Al trabajar una subfase, mover su tarjeta a En curso, añadir los resultados y pasarla a En revisión cuando cumpla su criterio de cierre.


\n
