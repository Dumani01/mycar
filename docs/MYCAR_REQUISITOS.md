# MyCar requisitos y criterios de aceptación

Fecha original: 26 de noviembre de 2026. Revisión académica base: 30 de noviembre de 2026. Esta matriz conserva el origen de sus 23 RF y 11 RNF; las extensiones aceptadas después se registran por separado y el estado se coteja en `MATRIZ_TRAZABILIDAD_EVIDENCIA_2026-12-12.md`.

MyCar centraliza la gestión de un único taller y la relación con los propietarios de vehículos. El resultado principal es un flujo trazable desde la solicitud de servicio hasta el cierre de la orden y la consulta del historial. Esta versión consolida lo registrado en los dos archivos de continuidad; no constituye una nueva aprobación del usuario ni acredita funciones implementadas.

## Fuentes y estado

- S1: `CONTEXTO_MAESTRO_MYCAR (1).md`, facilitado por el usuario, secciones 1–15.
- S2: `PROMPT_CONTINUIDAD_MYCAR (1).md`, facilitado por el usuario.
- S3: solicitud actual de comenzar la página desde los mockups y preparar el ZIP.
- Guías oficiales FWD: enunciado y plan de producción leídos directamente el 30/11. El contraste se documenta en `FASE_0_AUDITORIA_2026-11-30.md`; la numeración RF/RNF de esta matriz es propia de MyCar.
- Referencia visual vigente: la página actual. Bernny descartó los mockups originales como referencia el 2/12/2026.
- Video de la conversación con el jefe de curso: `IMG_3312.mov`, recibido y revisado el 2/12/2026. Hallazgos y límites de la transcripción en `VIDEO_JEFE_CURSO_2026-12-02.md`.

Estado de implementación: consultar el plan y la auditoría fechados el 30/11. La interfaz local, la migración SQL y los primeros endpoints de identidad y vehículos no acreditan todavía el recorrido completo de producción. Ningún criterio debe marcarse cumplido sin evidencia del sistema o del entregable correspondiente.

## Alcance y actores

| Actor | Necesidad | Restricción principal |
| --- | --- | --- |
| Propietario | Gestionar sus vehículos, citas, presupuestos e historial | Acceso únicamente a sus datos autorizados |
| Mecánico | Ejecutar y documentar los trabajos asignados | Acceso a órdenes asignadas; sin modificación arbitraria de precios |
| Administrador | Coordinar el taller, presupuestar, asignar y cerrar servicios | Operaciones y permisos controlados en backend |

El núcleo académico contempla un único taller. Posteriormente, el propietario aprobó un marketplace exclusivo para vehículos, separado del flujo de trabajo del taller y sin marketplace multi-taller; se documenta como extensión y no altera retroactivamente el conteo base de 23 RF y 11 RNF. OBD-II es una extensión experimental de solo lectura, subordinada a los requisitos académicos principales. Inventario, pagos en línea, facturación fiscal, OAuth y telemetría continua no se incorporan por aparecer en una imagen conceptual.

## Requisitos funcionales

P1 significa obligatorio dentro del alcance documentado; P2 significa extensión posterior. La prioridad es una organización de trabajo propuesta, no una nueva clasificación oficial del curso.

| ID | Requisito y descripción | Rol o módulo | Prioridad | Criterio de aceptación verificable | Fuente |
| --- | --- | --- | --- | --- | --- |
| RF-01 | Registrar propietarios y autenticar usuarios | Cuenta | P1 | Un propietario puede registrarse e iniciar sesión; credenciales inválidas se rechazan y el registro público no permite elegir administrador o mecánico | S1 §5,9 |
| RF-02 | Recuperar acceso y administrar perfil | Cuenta | P1 | El usuario recupera acceso mediante un mecanismo temporal verificado y modifica los campos permitidos de su propio perfil | S1 §6; mecanismo por definir |
| RF-03 | Administrar empleados y roles | Administrador | P1 | Solo un administrador autorizado asigna roles o habilita cuentas de empleados; los cambios se aplican también a la API | S1 §5,9 |
| RF-04 | Registrar y consultar vehículos propios | Propietario | P1 | El propietario gestiona los vehículos asociados a su cuenta; intentar consultar o modificar un vehículo ajeno se rechaza | S1 §5,10 |
| RF-05 | Registrar kilometraje declarado | Vehículos | P1 | Cada registro conserva valor, fecha y procedencia declarada; no se presenta como lectura electrónica | S1 §5,11 |
| RF-06 | Sugerir datos del vehículo mediante VIN | Integración externa | P1 | El backend consulta NHTSA vPIC y permite ingreso o corrección manual cuando no hay resultados o el servicio falla | S1 §8 |
| RF-07 | Solicitar servicio o cita | Propietario | P1 | El propietario crea una solicitud vinculada a su vehículo y puede consultar su estado | S1 §5 |
| RF-08 | Revisar solicitudes y confirmar agenda | Administrador | P1 | El administrador confirma o rechaza solicitudes; la fecha solicitada no se muestra como confirmada antes de la decisión | S1 §5 |
| RF-09 | Gestionar catálogo y precios base | Administrador | P1 | Los servicios y precios utilizados en presupuestos proceden de registros autorizados; el mecánico no puede cambiarlos sin permiso | S1 §5 |
| RF-10 | Preparar presupuestos con partidas | Administrador | P1 | Cada presupuesto identifica vehículo, servicios, cantidades y precios; los totales se calculan en servidor | S1 §5,10 |
| RF-11 | Aprobar o rechazar presupuesto propio | Propietario | P1 | Solo su propietario decide; la decisión queda registrada y un presupuesto rechazado no habilita su ejecución | S1 §5 |
| RF-12 | Crear y asignar órdenes de trabajo | Administrador | P1 | La orden se vincula con el presupuesto aprobado y un mecánico autorizado; el backend impide saltar la aprobación | S1 §5 |
| RF-13 | Ejecutar órdenes y documentar checklist | Mecánico | P1 | El mecánico registra trabajo, observaciones y checklist en sus órdenes; una orden no asignada queda inaccesible | S1 §5 |
| RF-14 | Cerrar servicios y actualizar historial | Orden e historial | P1 | El cierre autorizado conserva los trabajos realizados y los incorpora al historial correcto; repetir la petición no duplica el servicio | S1 §5; idempotencia propuesta |
| RF-15 | Consultar mantenimientos e historial | Propietario y mecánico autorizado | P1 | El propietario ve su historial y próximos mantenimientos; el mecánico ve únicamente la información necesaria para sus trabajos autorizados | S1 §5,6 |
| RF-16 | Presentar paneles diferenciados por rol | Interfaz | P1 | El propietario ve información esencial, cita, recordatorios y acciones rápidas; mecánico y administrador reciben vistas operativas acordes a sus permisos | S1 §11 |
| RF-17 | Ofrecer ocho agentes IA diferenciados | Centro IA | P1 | Existen ocho servicios con propósito, entradas, salidas, permisos, validaciones, errores y registros propios, verificables con pruebas simuladas | S1 §7 |
| RF-18 | Ejecutar recordatorios preventivos con n8n | WF-01 | P1 | Un workflow diario consulta datos válidos y genera notificaciones internas sin duplicarlas para un mismo evento | S1 §8 |
| RF-19 | Notificar nuevas solicitudes con n8n | WF-02 | P1 | Un webhook protegido procesa una solicitud y registra la notificación al taller y su ejecución | S1 §8 |
| RF-20 | Notificar servicios finalizados con n8n | WF-03 | P1 | Un webhook protegido verifica orden e historial y notifica al propietario correspondiente | S1 §8 |
| RF-21 | Gestionar privacidad y baja | Cuenta y gobernanza | P1 | Se registran consentimientos y solicitudes de rectificación o supresión; el usuario accede a políticas y condiciones | S1 §3,6 |
| RF-22 | Consultar indicadores y bitácoras | Administrador | P1 | Los indicadores se calculan sobre registros permitidos y los logs permiten identificar ejecuciones y fallos sin revelar secretos | S1 §5,7 |
| RF-23 | Consultar OBD-II en modo experimental | Mecánico | P2 | Con hardware compatible se muestran lecturas soportadas y su procedencia; una simulación se identifica siempre y no permite borrar DTC ni accionar componentes | S1 §12 |

## Extensión aprobada después del alcance académico base

| ID | Requisito y descripción | Rol o módulo | Estado y límite |
| --- | --- | --- | --- |
| RF-MKT-01 | Publicar vehículos propios en un marketplace dedicado a vehículos | Propietario / marketplace | En local: borradores, fotos, vista previa y estados de publicación. La ficha se prepara con datos que el propietario puede revisar; el marketplace no prueba titularidad legal. Moderación, denuncias y publicación pública siguen pendientes. Fuente: `docs/MARKETPLACE_2026-12-07.md` y `docs/AUDITORIA_MARKETPLACE_2026-12-09.md`. |

Esta ampliación corresponde también a HU-09 del anexo académico 12/12. Las funciones de CRM y reportes de errores tienen sus decisiones y evidencia separadas; no se mezclan con los 23 RF originales.

## Agentes de IA exigidos por el contexto

| ID | Agente | Resultado esperado y límite |
| --- | --- | --- |
| AG-01 | Asesor de mantenimiento | Sugerencias basadas en vehículo, kilometraje e historial; sin afirmar un diagnóstico |
| AG-02 | Clasificador de solicitudes | Categoría y prioridad tentativas sujetas a revisión humana |
| AG-03 | Asistente de presupuestos | Borrador basado en catálogo; sin inventar precios ni aprobarlo |
| AG-04 | Resumidor de historial | Resumen trazable de registros autorizados |
| AG-05 | Asistente automotriz | Explicaciones comprensibles para el propietario |
| AG-06 | Planificador operativo | Propuesta de agenda y asignación sin cambios automáticos |
| AG-07 | Analista de taller | Tendencias sustentadas en métricas agregadas reales |
| AG-08 | Auditor documental | Identificación de datos faltantes e inconsistencias sin alterar registros |

Fuente: S1 §7. Un asistente técnico o de diagnóstico adicional requiere definir su relación con estos ocho agentes; no reemplaza silenciosamente a ninguno.

## Requisitos no funcionales

| ID | Categoría | Requisito y criterio de aceptación | Fuente |
| --- | --- | --- | --- |
| RNF-01 | Seguridad | Contraseñas con bcrypt, JWT con expiración y autorización por rol y titularidad en servidor; las pruebas rechazan accesos de otro propietario o mecánico no asignado | S1 §3,9 |
| RNF-02 | Protección de secretos | Credenciales fuera del frontend y repositorio; `.env.example` contiene nombres y ejemplos inocuos; el ZIP no contiene secretos | S1 §3,9 |
| RNF-03 | Integridad | SQL relacional, DER y diccionario hasta 3FN; claves y transacciones protegen relaciones, decisiones, totales y cierre de órdenes | S1 §9,10 |
| RNF-04 | Usabilidad | Interfaz responsive con paleta negro/dorado aprobada posteriormente, navegación superior y panel de propietario simplificado; formularios y errores comprensibles en móvil y escritorio | S1 §11 y decisiones visuales posteriores de Bernny |
| RNF-05 | Accesibilidad | Controles con nombre accesible, teclado y foco visible; animaciones respetan reducción de movimiento y existe alternativa sin WebGL | S1 §11; detalle de teclado propuesto |
| RNF-06 | Resiliencia | API externa y agentes tienen timeout y errores controlados; un fallo de VIN permite completar manualmente el vehículo | S1 §7–9 |
| RNF-07 | Mantenibilidad | React/Vite/TypeScript y Express por capas; servicios de IA e integración separados y migraciones versionadas | S1 §9 |
| RNF-08 | Verificación | Pruebas unitarias y de permisos, transiciones y servicios con mocks; evidencias del flujo principal completo | S1 §3,9,14 |
| RNF-09 | Operación | Frontend y backend accesibles por HTTPS público, respaldos/restauración, logs y procedimiento de reversión documentados y comprobados | S1 §4 |
| RNF-10 | Rendimiento y disponibilidad | Definir cargas, tiempos y disponibilidad objetivo antes de aprobar este requisito; no hay umbrales numéricos confirmados en los archivos recibidos | S1 §3 |
| RNF-11 | Privacidad | Documentar finalidad, consentimiento, rectificación y supresión según las guías; definir conservación y tratamiento de órdenes históricas antes de implementar la baja | S1 §3,10; política concreta pendiente |

## Historias prioritarias y trazabilidad

Las siguientes historias organizan la primera entrega; no sustituyen el catálogo completo de historias solicitado por FWD. Estimaciones pendientes de conocer repositorio, recursos disponibles y observaciones del jefe de curso.

| ID | Historia | Aceptación | Requisitos |
| --- | --- | --- | --- |
| HU-01 | Como propietario, quiero registrar mi vehículo para solicitar servicios | El vehículo queda asociado a mi cuenta; puedo corregir los datos sugeridos por VIN y nadie ajeno puede leerlo | RF-04–06, RNF-01 |
| HU-02 | Como propietario, quiero solicitar una cita para llevar el vehículo al taller | Consulto una solicitud pendiente y distingo esa solicitud de una cita confirmada | RF-07–08 |
| HU-03 | Como administrador, quiero revisar solicitudes para coordinar la agenda | Puedo confirmar o rechazar con permisos de backend y la decisión es visible al propietario | RF-08, RNF-01 |
| HU-04 | Como administrador, quiero preparar un presupuesto para informar el trabajo y su costo | El presupuesto tiene partidas de catálogo y total calculado en servidor | RF-09–10 |
| HU-05 | Como propietario, quiero decidir sobre mi presupuesto para autorizar el servicio | Solo puedo decidir sobre el mío y la ejecución requiere aprobación registrada | RF-11–12 |
| HU-06 | Como mecánico, quiero consultar mis órdenes para documentar el trabajo asignado | Veo mis órdenes, actualizo checklist y no puedo modificar órdenes ajenas ni precios arbitrariamente | RF-12–13, RNF-01 |
| HU-07 | Como propietario, quiero consultar el servicio finalizado para conocer el mantenimiento realizado | El cierre aparece una sola vez en mi historial y genera la notificación correspondiente | RF-14–15, RF-20 |
| HU-08 | Como usuario, quiero entender y controlar el uso de mis datos para gestionar mi privacidad | Accedo a políticas, consentimientos y solicitud de rectificación o baja | RF-21, RNF-11 |

## Pantallas derivadas para los mockups

| Grupo | Pantallas mínimas | Trazabilidad |
| --- | --- | --- |
| Acceso | Login, registro, recuperación y nueva contraseña | RF-01–02 |
| Propietario | Dashboard simple, vehículos, ficha, kilometraje, solicitudes, citas, presupuesto y decisión, seguimiento, historial, recordatorios | RF-04–08, RF-11, RF-14–16 |
| Mecánico | Dashboard operativo, órdenes asignadas, detalle, checklist y observaciones | RF-12–13, RF-16 |
| Administración | Dashboard, usuarios/roles, solicitudes, agenda, catálogo, editor de presupuesto, asignación y cierre, reportes y bitácoras | RF-03, RF-08–10, RF-12, RF-14, RF-22 |
| IA | Acceso y estados de los ocho agentes según rol | RF-17 |
| Integraciones | Estados de consulta VIN, notificaciones y registros de workflows | RF-06, RF-18–20 |
| Cuenta y privacidad | Perfil, consentimientos, políticas, términos, rectificación y solicitud de baja | RF-02, RF-21 |
| Extra experimental | Lecturas OBD-II en panel mecánico con modo simulado claramente indicado | RF-23 |

Cada pantalla debe contemplar carga, vacío, error, permisos y adaptación móvil cuando corresponda. No basta con mostrar un dashboard por rol para considerar terminada la cobertura de mockups.

## Decisiones registradas y asuntos por cerrar

Decisiones registradas en S1 y S2: nombre MyCar; un taller; roles propietario, mecánico y administrador; diseño dark navy glass con azul/cian; propietario simplificado; ocho agentes; NHTSA vPIC; tres workflows n8n; OBD-II experimental. Son decisiones trasladadas del contexto anterior.

Pendientes que afectan al diseño o implementación:

1. Contrastar las exigencias con los DOCX oficiales y extraer del video cambios, decisiones y dudas sin atribuir al jefe de curso frases que no haya dicho.
2. Recuperar los PNG y TSX originales para comprobar fidelidad visual. Hasta entonces cualquier interfaz es una interpretación de la especificación escrita.
3. Inspeccionar el repositorio real, si existe, antes de planificar sobre trabajo supuestamente implementado.
4. Precisar estados y transiciones de solicitud, cita, presupuesto y orden; permisos de cierre, reprogramación, cancelación y rechazo.
5. Definir moneda, impuestos, vigencia y cambios de presupuestos aprobados; no asumir CRC ni USD.
6. Resolver disponibilidad del taller, duración de servicios y reglas de conflictos de agenda.
7. Definir recuperación de acceso, canales de notificación, conservación de datos y tratamiento de baja con órdenes históricas.
8. Definir métricas operativas con sus estados, períodos y denominadores, y objetivos cuantitativos de rendimiento.
9. Confirmar datos de portada y revisar viabilidad del cronograma: avances el 3 y 9 de diciembre y exposición el 15 de diciembre de 2026, según S1 y S2.

## Criterios para las entregas

**Primera interfaz revisable:** navegación por rol y pantallas del flujo principal, adaptación a móvil, estilo documentado, estados de formulario y datos de demostración identificados. El selector de rol de una demostración no constituye autenticación ni autorización real.

**Aplicación funcional:** API, SQL, autenticación y permisos reales; flujo completo persistido; ocho agentes, API externa, tres workflows y pruebas. La persistencia local de un prototipo no satisface este criterio.

**Entrega académica y producción:** cobertura de RF/RNF/HU y mockups, marca, DER/diccionario, anteproyecto y plan de producción con los apartados que confirmen las guías; despliegue público y evidencias verificadas, sin secretos.

**ZIP de continuidad:** código y archivos realmente disponibles, instrucciones reproducibles, contexto, lista de pendientes y manifiesto de archivos. No se declararán 41 archivos, 29 MB, mockups originales ni integraciones completas sin comprobarlos.
