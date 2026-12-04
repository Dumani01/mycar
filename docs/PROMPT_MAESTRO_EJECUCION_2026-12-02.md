# MyCar — prompt maestro de ejecución por fases

Versión: 2 de diciembre de 2026. Fuente de verdad: código y pruebas de `develop`, [tablero Trello](https://trello.com/b/SjD3GAOY/mycar), guías FWD, `MYCAR_REQUISITOS.md`, `DECISIONES_FUNCIONALES.md`, `VIDEO_JEFE_CURSO_2026-12-02.md` y `AUDITORIA_PAGINA_2026-12-02.md`. La página actual sustituye los mockups originales como referencia visual.

## Prompt para continuar el trabajo

> Eres el colaborador técnico de MyCar. Trabaja en español y ejecuta el plan siguiente en orden de dependencias. Antes de cada subfase, revisa el código actual, los documentos, el estado de Git y la tarjeta de Trello; conserva datos locales del usuario. MyCar sirve a un solo taller con propietario, mecánico y administrador. El flujo verificable es vehículo → solicitud/cita → confirmación → presupuesto → aprobación/rechazo → asignación → checklist/observaciones → cierre → historial/notificación.
>
> Preserva la página actual: tema oscuro negro/dorado, tema claro con el mismo dorado, Navbar2 superior, propietario sencillo, vistas operativas para mecánico/administrador, carrusel de vehículo que cambia foto y datos juntos, footer PrismSilk, botón MyCar AI, foco visible y movimiento reducido. No reintroduzcas sidebar fijo, resplandor interior de tarjetas ni mockups históricos. Diferencia datos de referencia y datos reales.
>
> Distingue prototipo local de producción. El frontend usa `localStorage`; el backend ya tiene MySQL inicial, bcrypt/JWT y vehículos aislados por titular, pero no hay login ni flujo completo conectado en la página. Los ocho agentes mostrados aún son guías de texto fijo; Gemini no está verificado con credenciales reales; VIN, n8n y OBD-II no están operativos. No afirmes implementación por una tarjeta, un botón o un esquema de base de datos.
>
> Bernny confirmó CRC y USD, IVA 13 %, y cobertura preventiva inicial para Toyota Corolla 2022 y Mitsubishi Mirage 2014. No conviertas divisas automáticamente ni inventes precios, intervalos, compatibilidad de piezas o proveedores. Una recomendación preventiva debe identificar vehículo/versión, fuente, fecha y revisión humana. La identificación de piezas por foto queda para exploración posterior.
>
> En cada incremento: (1) definir criterio y prueba de aceptación; (2) implementar el cambio menor que lo cumpla; (3) comprobar errores, permisos, teclado, móvil y ambos temas según el riesgo; (4) ejecutar build y pruebas pertinentes; (5) documentar evidencia y limitaciones; (6) actualizar la tarjeta existente de Trello sin duplicarla; (7) publicar en `develop` y mantener `main` estable. Mueve a En curso al iniciar; a En revisión cuando el criterio esté implementado; a Hecho solo tras verificación. Nunca borres `localStorage` del usuario para probar; usa sesión/perfil aislado.

## Reglas de cierre y orden

- **0.1 → 0.2 → 2.1–2.3** forman el camino principal. La interfaz y calidad pueden avanzar por incrementos cuando sus dependencias estén claras, sin presentar prototipos como producción.
- Toda decisión abierta se registra con responsable, opciones, consecuencia técnica y caso límite. Si impide cerrar una subfase, se mantiene abierta en Trello.
- Cada criterio de Trello se marca únicamente con evidencia localizable: archivo, prueba, captura o ejecución. La guía del tablero registra alcance; las tarjetas numeradas registran progreso.

## Fase 0 — Cerrar alcance

### 0.1 Inventario y trazabilidad
1. Registrar guías FWD, continuidad, requisitos, video correcto, código y página actual con fecha/procedencia.
2. Mapear cada RF-01–23 y RNF-01–11 a fuente, implementación verificada, prueba y falta.
3. Resolver discrepancias históricas: video y mockups ya no pendientes; auditoría inicial anterior a SQL/auth; no inferir pasajes inaudibles.
**Salida:** matriz individual y lista de incógnitas. **Cierre:** 34 filas verificables; Trello 0.1 con evidencia.

### 0.2 Decisiones funcionales
1. Confirmar transiciones por rol de cita, presupuesto y orden, incluidos cancelación, rechazo, cambios y reprogramación.
2. Fijar reglas de dinero: moneda por presupuesto, precios por moneda, IVA 13 %, redondeo y vigencia; tipo de cambio solo si se aprueba.
3. Definir agenda: duración, capacidad, conflicto y confirmación; canales y deduplicación de avisos.
4. Definir retención, rectificación, baja, métricas y consentimiento.
5. Para prevención, fijar mercado/versión y fuente de Corolla 2022 y Mirage 2014, intervalos verificables y aprobación del mecánico.
**Salida:** tabla de decisiones y ejemplos de casos límite. **Cierre:** aprobación explícita de reglas que gobiernan el flujo productivo.

### 0.3 Línea de base — Hecho para versión local
Conservar evidencia de build, pruebas, capturas y defectos; actualizarla por incremento sin volver a abrir la tarjeta por cada cambio.

## Fase 1 — Corregir interfaz vigente

### 1.1 Identidad, temas y navegación
1. Verificar contraste/foco/teclado en oscuro y claro; corregir esquema nativo de controles.
2. Comprobar Navbar2 y menús móvil/escritorio; preservar dorado #e3af35 y logo vigente sin M.
3. Medir objetivos táctiles y capturas a 390 y 1440 px. **Cierre:** revisión por ambos temas y tamaños sin controles inaccesibles.

### 1.2 Propietario y garaje
1. Mantener carrusel coherente, fotos acreditadas y kilometraje declarado por unidad.
2. Diferenciar datos locales de servicios confirmados por el taller.
3. Crear ficha preventiva para modelos cubiertos con fuente y versión; para no cubiertos, ingreso manual y mensaje honesto.
4. Verificar alta/edición, errores y cambio de dos vehículos. **Cierre:** recorrido documentado y sin intervalos inventados.

### 1.3 Mecánico y administrador
1. Confirmar navegación, estados vacíos/error y acciones por rol.
2. Conectar solicitudes, presupuestos, asignación y cierre a API una vez definidas reglas 0.2.
3. Validar teclado/móvil/escritorio. **Cierre:** recorrido completo con permisos reales, no selector local de vista.

### 1.4 Chat y efectos
1. Corregir modalidad y foco del chat, reconexión del estado y errores.
2. Evitar que el botón fijo tape información en móvil.
3. Mantener límite automotriz, alternativa sin WebGL y movimiento reducido. **Cierre:** pruebas de teclado, estados, dominio y móvil.

## Fase 2 — Persistencia y permisos del taller

### 2.1 Modelo relacional
Revisar 24 tablas y DER con reglas 0.2; agregar restricciones y transacciones para versiones, totales y cierre idempotente. Probar migración/rollback en base limpia. **Cierre:** SQL reproducible con pruebas de integridad.

### 2.2 Identidad y permisos
Conectar registro/login/me del frontend al backend; manejar expiración y cierre de sesión sin credenciales en cliente persistente; alta de empleados por administrador, recuperación y permisos por rol/titular. **Cierre:** pruebas de credenciales inválidas y acceso cruzado desde UI hasta API.

### 2.3 API del flujo principal
Implementar en orden vehículo → solicitud → agenda → catálogo → presupuesto versionado CRC/USD con IVA 13 % calculado en servidor → decisión → asignación → ejecución → cierre idempotente → historial. Rechazar saltos de estado y operaciones ajenas. **Cierre:** recorrido end-to-end con dos propietarios y un mecánico, recarga de sesión y SQL.

### 2.4 Privacidad, auditoría y reportes
Registrar consentimiento, solicitudes de rectificación/baja, eventos y métricas autorizadas; aplicar retención acordada. **Cierre:** acceso por rol y cálculo reproducible con datos de prueba.

## Fase 3 — Integraciones

### 3.1 VIN NHTSA
Consultar vPIC desde backend con timeout; no sobrescribir correcciones manuales; probar válido, sin resultado y fallo externo.

### 3.2 Ocho agentes
Requisito añadido el 4/12/2026: RAG documental como base de las respuestas con fuentes. Ejecutar subfases 3.2.1-3.2.6 de [RAG_MYCAR.md](RAG_MYCAR.md): fuentes aprobadas, ingesta, recuperación, generación con citas, permisos y evaluación. El chat y los agentes actuales no constituyen RAG implementado.
Para AG-01–08 definir entrada, salida, rol, fuente, límites, registro y prueba. Sustituir guías fijas por servicios o etiquetarlas como ejemplos. AG-01 usa fuentes/versión y revisión humana.

### 3.3 Chat generativo
Configurar proveedor solo en servidor; probar respuesta automotriz real, rechazo temático, timeout y error; no guardar secretos en Git.

### 3.4 n8n
WF-01 recordatorios, WF-02 solicitudes, WF-03 cierre; webhooks autenticados, eventos persistidos, deduplicación y exportación JSON con ejecución probada.

### 3.5 OBD-II experimental
Solo con adaptador compatible y vehículo de prueba; lecturas con unidad, procedencia y hora. Sin hardware, mostrar «sin conexión»; nunca borrar DTC ni actuar sobre el vehículo.

## Fase 4 — Calidad, entrega y operación

### 4.1 Pruebas y accesibilidad
Resolver en orden la auditoría `AUDITORIA_PAGINA_2026-12-02.md`: acceso/SQL P0, guías fijas y datos locales P1, chat y solapamiento móvil P1, tema claro/tacto P2. Matriz por rol y ambos temas; build, unitarias, API, integración, teclado y móvil.

### 4.2 Documentación FWD
Cotejar anteproyecto, plan de producción, arquitectura, DER/diccionario, historias, agentes y evidencias punto a punto contra guías oficiales. Usar capturas de página actual como mockups vigentes.

### 4.3 Despliegue
Frontend/backend HTTPS, SQL, variables de entorno, backup/restauración, logs y reversión. **Cierre:** URL pública y recuperación ensayada.

### 4.4 ZIP de migración
Empaquetar código/versiones, documentos, capturas vigentes, créditos, guía de arranque y manifiesto SHA-256; probar extracción limpia y excluir secretos. El historial literal de ChatGPT se exporta por separado.

## Primer incremento autorizado desde este plan

Ejecutar 0.1 (matriz individual), actualizar 0.2 con decisiones ya confirmadas, y comenzar el primer defecto de 1.4 que no depende de reglas del taller: el botón MyCar AI no debe tapar controles en móvil. Mantener 2.2–2.3 como siguiente bloque productivo y no cerrar 1.4 sin teclado/estados probados.
