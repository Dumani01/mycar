# CONTEXTO MAESTRO — MYCAR / PROYECTO FINAL FWD COSTA RICA

> **Versión de migración:** 26/11/2026. Documento de transferencia de conocimiento de una conversación previa. Preserva las decisiones, los requisitos y el alcance; **no equivale a una exportación literal** del historial completo de mensajes. Las fechas reflejan lo hablado; el estado técnico debe verificarse en cada nuevo entorno.

## 1. Datos fundamentales y estado del proyecto

- **Proyecto vigente:** **MyCar**. Título formal: *MyCar — Sistema Inteligente de Gestión y Mantenimiento Automotriz*.
- **Nombre histórico ya sustituido:** AutoTrack AI. Algunos recursos antiguos y la primera versión del anteproyecto pueden contenerlo. No reintroducir ese nombre en versiones nuevas salvo para el historial de archivos.
- **Contexto académico:** Proyecto Final Full Stack del programa FWD Costa Rica, modalidad **individual**. Área de aplicación: un **único taller mecánico** y propietarios de vehículos, NO marketplace multi-taller.
- **Problema:** gestión desarticulada de propietarios, vehículos, solicitudes, citas, presupuestos, órdenes de trabajo, mantenimientos y comunicación de resultados.
- **Objetivo de negocio:** centralizar el flujo desde la solicitud hasta el cierre de la orden, manteniendo trazabilidad y un historial accesible al propietario, con IA de asistencia y automatizaciones.
- **Fecha de partida del plan:** 23/11/2026. **Primer avance:** jueves 03/12/2026. **Segundo avance:** miércoles 09/12/2026. **Exposición final:** martes 15/12/2026. A fecha de esta migración (26/11/2026), esos hitos son futuros y el cronograma debe revisarse según el trabajo real.
- **Situación real conocida:** el anteproyecto y el plan de producción se redactaron como borradores y se generaron mockups. **En esta conversación NO quedó documentada una implementación funcional, repositorio MyCar, API desplegada, base MySQL aplicada, agentes conectados, n8n implementado, ni conexión OBD-II real.** No dar por hecho que existen.
- **Datos no suministrados para portada:** nombre completo del estudiante, grupo y nombre del profesor. Conservar campos de edición; no inventar.

## 2. Archivos que constituyen la fuente de verdad

- `01_GUIAS_OFICIALES_FWD/Proyecto_Final_FullStack_FWD (1).docx` y `Proyecto_Final_FullStack_FWD (1)(1).docx`: el segundo es una copia idéntica a nivel de bytes del primero. Se conservan ambos porque el usuario pidió migrar todos los originales.
- `01_GUIAS_OFICIALES_FWD/Plan_de_Produccion_FWD.docx`: guía para la entrega del despliegue.
- `02_DOCUMENTOS_TRABAJADOS/MyCar_Anteproyecto_FWD_2026_Mockups_Aprobados.docx`: última versión del anteproyecto Word de esta sesión, con propuesta de mockups; revisarlo antes de entregar. Hay versiones previas para historial.
- `02_DOCUMENTOS_TRABAJADOS/MyCar_Plan_de_Produccion_FWD_2026_Borrador.docx`: versión 0.1, **no despliegue real**.
- `03_MOCKUPS_APROBADOS/`: imágenes de diseño elegidas por el usuario, con matices y prioridades indicados más abajo.
- `04_COMPONENTES_UI_ORIGINALES/`: código React + TSX que aportó el usuario por texto pegado. Es **referencia de implementación**, no una app terminada.
- `05_OBDII_PROTOTIPO/`: notas, script de primera prueba y captura Autel. No probado en hardware.

## 3. Exigencias oficiales FWD — anteproyecto

El documento de enunciado oficial exige:

1. Portada con proyecto, estudiante, grupo, profesor, programa y fecha; índice.
2. Introducción, desarrollo con módulos/roles/entidades/agentes/APIs/workflows, objetivo general y entre 3–6 objetivos específicos con verbos en infinitivo.
3. Requisitos funcionales **RF-01...** y no funcionales **RNF-01...** numerados, con nombre, descripción, prioridad y rol/módulo; seguridad, rendimiento, disponibilidad, usabilidad, mantenibilidad y privacidad.
4. Historias de usuario **HU-01...** con «Como [rol], quiero [acción], para [beneficio]», criterios de aceptación, prioridad/estimación y requisitos asociados.
5. **Mockups de todas las pantallas**: login/registro/recuperación, dashboard por rol, cada módulo y agente IA, API externa, perfil, privacidad, términos y eliminación de cuenta; vistas clave escritorio y móvil.
6. **Libro de marca completo**: significado/misión/visión/valores/público; logo y variantes, retícula/área protegida, tamaños mínimos; colores HEX/RGB/CMYK; tipografías; iconografía/fotografía; tono, malos usos y aplicaciones.
7. Cronograma por día/bloque real con fecha, día, actividad, RF/HU, entregable y estado, alineado a avances 3 y 9 diciembre.

La guía de proyecto completo pide además React, Node.js + Express por capas, MySQL u otro SQL relacional con DER y diccionario normalizado hasta 3FN; seguridad **bcrypt + JWT**; permisos por rol revisados también en el backend; middlewares; `.env` y `.env.example`; **al menos 8 agentes IA distintos dentro de services**, cada uno con propósito/rol/entradas/salidas/proveedor/protección y logs; **al menos una API externa real** desde backend; **tres workflows n8n**, exportados y descritos; pruebas unitarias Jest o equivalente; GitHub con main/develop/feature/fix, commits/PR; gobernanza conforme al contexto de Ley 8968 CR: políticas, consentimiento, rectificación y supresión; funcionamiento responsive y URL pública de producción. No se aceptan secretos en el repositorio ni en documentos entregados.

## 4. Exigencias oficiales — Plan de Producción

Documento independiente del anteproyecto, cubriendo **18 apartados**: portada e índice; introducción; objetivos; diagrama de arquitectura; proveedores y justificación; comparación >=2 opciones por componente; costos estimados; nombres de variables de entorno; instalación/migraciones SQL y control de acceso; despliegue GitHub; dominio/HTTPS; seguridad y CORS; respaldos y restauración; monitoreo/logs; reversión de despliegues; pruebas **sobre URL pública**; limitaciones; conclusiones.

El frontend y backend deben ser accesibles por URL pública; base SQL y n8n deben operar de manera controlada; agentes IA y API externa desde backend. Fotografías/capturas de pruebas reales solo después de realizarlas. Credenciales de prueba por rol se entregan al docente por canal seguro, nunca dentro del ZIP ni README. No usar «localhost» como único despliegue final.

## 5. Enfoque de negocio definitivamente aprobado: B

**MyCar NO es solamente una app de seguimiento personal ni un marketplace de talleres.** Es un sistema para tres actores en **un taller**:

- **Propietario/cliente:** registro, login, consentimientos; alta de vehículos (VIN opcional y corrección manual); kilometraje declarado; solicitar/consultar citas; consultar, aprobar o rechazar sus presupuestos; seguimiento de servicios; historial propio; próximos mantenimientos; recomendaciones IA no técnicas; perfil, privacidad y baja.
- **Mecánico:** login asignado por admin, consulta de órdenes asignadas; fichas autorizadas; checklist de servicio, observaciones técnicas y avance de estados; registro de trabajos y resultados; asistente IA de apoyo técnico. No acceder sin autorización a otros vehículos/clientes ni modificar presupuestos arbitrariamente.
- **Administrador:** gestión de empleados y roles, solicitudes, calendario, catálogo, precios base, presupuestos, aprobación, asignación de órdenes, dashboards/analítica, logs de agentes/n8n, gobernanza y reportes. No se presupone múltiples sucursales.

**Proceso de negocio imprescindible:** cliente registra vehículo → solicita cita/revisión → admin revisa/confirma → prepara presupuesto basado en catálogo → propietario aprueba/rechaza → admin asigna mecánico → mecánico documenta ejecución y checklist → cierre autorizado → historial actualizado → notificación n8n y resumen visible al propietario. Cada estado debe validarse en backend; fechas y precios definitivos NO deben depender de alucinaciones IA.

## 6. Módulos acordados

- Cuenta/autenticación, recuperación y perfil.
- Vehículos (datos básicos, VIN opcional, kilometraje e historial).
- Solicitudes y citas.
- Catálogo de servicios y presupuestos con partidas.
- Órdenes y ejecución mecánica, checklist/estados.
- Historial de mantenimiento y recordatorios.
- Centro de IA especializado según rol.
- Administración, reportes y bitácoras.
- Privacidad, condiciones, consentimientos y baja.
- **Módulo experimental posterior:** diagnóstico OBD-II de solo lectura en panel del mecánico; no confundir con requisito obligatorio para aprobar FWD.

## 7. Ocho agentes de IA (propuesta oficial del anteproyecto)

| Código | Agente | Roles | Entradas clave | Salida/control |
|---|---|---|---|---|
| AG-01 | Asesor de mantenimiento | Propietario | Vehículo, año, km declarado, historial | Revisiones sugeridas sin afirmar diagnóstico |
| AG-02 | Clasificador de solicitudes | Administrador | Texto de solicitud y categorías | Categoría/prioridad tentativa; decisión humana |
| AG-03 | Asistente de presupuestos | Administrador | Catálogo de precios y servicios | Borrador sin inventar precios; aprobación humana |
| AG-04 | Resumidor de historial | Propietario/mecánico autorizado | Órdenes de vehículo permitido | Resumen cronológico trazable |
| AG-05 | Asistente automotriz | Propietario | Pregunta, datos mínimos autorizados | Explicaciones generales, sin reemplazar mecánico |
| AG-06 | Planificador operativo | Administrador | Órdenes, tiempos, agenda y carga | Propuesta de asignación sin modificar automáticamente |
| AG-07 | Analista de taller | Administrador | Métricas agregadas reales | Tendencias, cuellos de botella, no inventar datos |
| AG-08 | Auditor documental | Mecánico/admin | Orden, checklist, presupuesto y registros | Campos faltantes/inconsistencias sin alterar registros |

Todos deben estar implementados en `backend/services`, compartir cliente/proveedor si conviene pero tener interfaces/prompts/entradas/salidas/validaciones/logs propios y permisos de backend; límites de uso, mensajes de error y pruebas con respuestas simuladas. Proveedor conversado: Gemini API desde servidor, credencial en entorno. **Ojo:** en algunos mockups aparece un «Agente de Diagnóstico» automotriz; si se incorpora, decidir si es una faceta de uno de los ocho agentes (con ámbito documentado) o un noveno agente. No sustituir silenciosamente el listado académico.

## 8. API externa y n8n

**API externa elegida:** NHTSA vPIC: `https://vpic.nhtsa.dot.gov/api/`, decodificar VIN para sugerir marca/modelo/año cuando está disponible. No cobertura garantizada en todos los vehículos de Costa Rica; frontend siempre permite corrección/entrada manual. Llamar desde `backend/services` con timeout y errores controlados. No confundir decodificación de VIN con diagnóstico OBD-II: son integraciones diferentes.

**3 workflows obligatorios:**

1. **WF-01 Recordatorios preventivos:** ejecución diaria, consulta recordatorios por API interna, validación de fechas/km disponibles, generación de notificación sin duplicados (idempotencia).
2. **WF-02 Nueva solicitud de servicio:** webhook protegido desde backend, confirmar evento, notificación al taller/administración, log de ejecución.
3. **WF-03 Servicio finalizado:** webhook protegido al cerrar orden, verificar orden/historial, notificar propietario y registrar ejecución.

En primera versión usar notificaciones internas; correo/mensajería reales son extras si el tiempo alcanza. Exportar los 3 JSON de workflows al repositorio y documentar los triggers, la autenticación y los resultados.

## 9. Stack, arquitectura y seguridad

- Monorepo ligero: `frontend/` React + Vite + TypeScript, Tailwind CSS y estructura compatible con shadcn/ui; `backend/` Node.js + Express organizado en rutas, controladores, modelos, servicios y middlewares; `database/` migraciones/seeds; `n8n/` JSON; `docs/` anteproyecto/arquitectura/DER/protocolos; `tests/`.
- MySQL SQL relacional con normalización >= 3FN, FKs, restricciones e integridad de operaciones; usuario/roles muchos-a-muchos y registros de consentimientos, logs IA/integraciones, solicitudes eliminación.
- `bcrypt` para hashes; JWT con expiración y secreto `.env`; autorización por rol y por titularidad en cada endpoint sensible; no creer que ocultar botones es suficiente.
- Validar formularios/entradas; no exponer tokens ni API keys en frontend; HTTPS, CORS y estrategia de sesión adecuadas; manejar errores de servicios externos; tests de middleware, endpoints, servicios y agentes usando mocks.
- Rama `main` para versión entregable, `develop` para integración, ramas `feature/*` y `fix/*`, historial de commits/PR.
- **Propuesta de despliegue (no confirmado):** React en Vercel; Express + MySQL + n8n en Railway o equivalentes, en URL pública. Revisar precios/límites oficiales antes de contratar. El plan de producción adjunto es un borrador que aún necesita URLs reales, respaldo y evidencias.

## 10. Modelo de datos preliminar de anteproyecto

Entidades identificadas en `MyCar_Anteproyecto_FWD_2026_Mockups_Aprobados.docx` (lista orientativa; consultar documento y normalizar en DER final):

`usuarios`, `roles`, `usuarios_roles`, `vehiculos`, `kilometrajes`, `tipos_servicio`, `solicitudes`, `citas`, `presupuestos`, `presupuesto_detalles`, `ordenes_trabajo`, `ordenes_detalle`, `notificaciones`, `ejecuciones_ia`, `integraciones_log`, `consentimientos`, `solicitudes_eliminacion` y otras entidades auxiliares que figuren en el documento. NO prometer un número definitivo de tablas hasta que el DER, diccionario y scripts SQL estén completos. Identificar PK, FK, cardinalidad, claves únicas, estados y auditoría. Un propietario no puede leer vehículos de otro. Los mecánicos ven solo órdenes asignadas. Transiciones y totales calculados y validados en el servidor.

## 11. Diseño visual — decisión prioritaria del usuario

**No usar el estilo beige/marrón del componente de dashboard original.** Usar su composición de tarjetas/contenedores y animaciones, pero adaptar toda la interfaz a la marca MyCar.

**Paleta definida en el anteproyecto:**
- Azul noche `#10283F`
- Azul acción `#1571D2`
- Cian de IA `#09B7CC`
- Fondo claro `#EAF4FA` (acento, sin obligar a modo claro)
- Texto primario `#1F2B3B` en superficies claras; texto blanco/frío en oscuras.

**Estilo aprobado:** dark navy premium, glassmorphism/liquid glass, paneles translúcidos, cian/azul luminoso, profundidad de reflejos/blur, componentes redondeados, contraste legible, responsive; diseño elegante y suficientemente dinámico, sin saturar. **Navbar** tipo liquid glass inspirado por `liquid-glass-navbar.tsx`, con barra/píldora flotante, transición fluida del ítem activo; respetar accesibilidad/reduced motion y fallback sin WebGL. Segundo archivo `glassy-dashboard.tsx` aporta diseño de paneles y usos de GSAP/manrope/lucide. Los códigos son recursos compartidos, no fueron integrados aún a un repositorio MyCar.

**Mockups de referencia de mayor prioridad:**
1. `01_administrador_desktop.png`: panel técnico/empresarial con KPIs de vehículos, citas, órdenes, ingresos, gráficos, tabla de órdenes y actividad IA.
2. `03_mecanico_desktop.png`: panel de mecánico con órdenes kanban, ficha, checklist, ayudas IA, agenda y métricas técnicas.
3. `04_login_desktop.png`: landing y login llamativos; **los botones de login social del concepto son solo visuales** si no se implementa OAuth; no prometérselos al profesor.
4. `05_propietario_simplificado_desktop.png`: **DIRECCIÓN MÁS RECIENTE**, dueño ve solo vehículo/modelo/placa/año/km declarados, próxima cita/mantenimiento, recordatorios, acciones rápidas, historial de 2–3 ítems y consejos claros. Sin gráficos densos ni diagnósticos técnicos. Esta imagen **reemplaza la prioridad** de `02_propietario_desktop_detallado.png`.
5. `06_propietario_movil_concepto_anterior.png`: diseño móvil previo, más cargado; actualizarlo para que siga el propietario simplificado. Conservar para referencia pero NO como especificación final.

**Precaución sobre las imágenes:** son mockups visuales generados, contienen cifras/fechas ficticias (p.ej. 2024), nombres de vehículos, importes en USD, posible telemetría no soportada (nivel de combustible o «salud» electrónica) y funciones extra como inventario, eficiencia de herramientas, redes sociales de login, login Apple, etc. NO implican que estos datos ni sistemas estén disponibles. La implementación de MyCar debe usar datos reales de SQL o semillas claramente identificadas y reflejar solo los módulos acordados. Si el usuario desea moneda costarricense, confirmar CRC antes de fijar formato.

El profesor requiere mockups de TODAS las pantallas, más pantallas para cada agente y vistas responsive. La documentación tiene bocetos preliminares para muchas; la mejora estética elegida aún se debe extender y revisar página a página antes de calificarla como final.

## 12. OBD-II: nueva idea y estado experimental

El usuario mostró una búsqueda de dispositivos **Autel** y preguntó si MyCar podía leer la computadora electrónica del vehículo, conectar una laptop y ofrecer diagnóstico en el panel mecánico. Se explicó que para código propio no basta con un escáner Autel cerrado: se requiere una interfaz OBD-II con protocolo documentado, idealmente USB ELM327-compatible en Windows.

**Estado declarado por el usuario:** **aún no tiene adaptador OBD-II**, no reportó marca/modelo/año del vehículo de pruebas. **No se ha conectado hardware ni leído datos reales.**

Opciones tratadas:
- OBDLink SX USB: se habló de él como entrada pero se advirtió que está **descontinuado**.
- OBDLink EX USB: alternativa para Windows/puerto COM; en la conversación se mencionó un aviso del fabricante del 17/11/2026 sobre comunicación en ciertas revisiones Rev 2.7.1. **Verificar vigencia y compatibilidad con fuentes oficiales antes de comprar**.
- OBDLink LX Bluetooth: alternativa con más configuración de emparejamiento. No comprar scanner Autel caro solo por integrar con una app propia.

Arquitectura: puerto OBD-II vehículo → adaptador USB → Windows puerto COM → pequeño lector local Node.js (`serialport`) o Web Serial en navegador compatible → envío controlado a backend Express por HTTPS → registros SQL/IA → panel mecánico. Backend remoto no tiene acceso directo al puerto USB local. La detección de NHTSA VIN es separada de OBD-II. Usar SOLO consultas de lectura para MVP; no borrar DTC, reprogramar ECU ni activar actuadores.

Comandos de prueba acordados: `ATZ`, `ATE0`, `ATL0`, `ATS0`, `ATH0`, `ATSP0`, `0100` (PIDs soportados), `010C` (RPM), `0105` (temperatura refrigerante), `010D` (velocidad), `03` (DTC almacenados). Un vehículo no necesariamente soporta todos. Lecturas genéricas no garantizan ABS/airbag, batería, frenos, kilometraje total, sensores TPMS ni «salud» real del vehículo. **No generar diagnósticos ni porcentajes de confianza falsos**. El prototipo JS está en `05_OBDII_PROTOTIPO/test-obd.mjs`; no ha sido probado en carro real.

Para iniciar en Windows: `node -v`, `npm -v`, `mkdir mycar-obd`, `cd mycar-obd`, `npm init -y`, `npm install serialport`; buscar puertos `[System.IO.Ports.SerialPort]::GetPortNames()` o en `devmgmt.msc`; ejecutar `node test-obd.mjs COM3` ajustando el puerto. Probar primero con OBDwiz si se usa OBDLink; cerrar OBDwiz antes de abrir el puerto en Node. Hacer pruebas con vehículo estacionado y ventilación apropiada. Solo lectura. Incluir simulador identificado para la exposición si hardware no está disponible.

**Conflicto de alcance a resolver:** anteproyecto inicial enumera «No incorporar OBD» en riesgos/exclusiones por plazo. Después se habló de OBD como **módulo experimental adicional** que no debe desplazar 8 agentes y workflows obligatorios. Al revisar el anteproyecto final, actualizar la sección de alcance para reflejar esta distinción de forma explícita, o dejarlo fuera de la calificación principal si no hay dispositivo.

## 13. Cronología de las decisiones de la conversación

1. El usuario pidió temas para proyecto final frontend/backend. Se propusieron sistemas empresariales y cotidianos.
2. Indicó 1–2 semanas de desarrollo, modalidad individual, proyecto innovador con IA, cotidiano, con exposición el 15/12; la documentación escrita debía ir primero.
3. Se propuso «GastoClaro IA» (finanzas personales) y hasta se redactó un borrador en conversación; el usuario lo **descartó expresamente**. No usarlo.
4. Se adjuntó el enunciado FWD que mostró requerimientos exigentes (8 agentes, 3 n8n, etc.). Se propusieron 8 nuevos temas.
5. Se exploró «EduMind AI» (aprendizaje), con roles, API Open Library, 8 agentes académicos y 3 workflows. Luego el usuario cambió de idea. **No es el tema final.**
6. Escogió «AutoTrack AI», a partir de un diseño de referencia automotriz de Dribbble, y confirmó **enfoque B**: propietarios + gestión de taller, un solo taller.
7. Se comenzó el anteproyecto Word, con objetivos, requisitos, historias, mockups, marca, agentes y cronograma.
8. Pidió cambiar el nombre a **MyCar** y conservar de referencia los documentos oficiales del curso.
9. Se creó un borrador del **Plan de Producción** separado, con propuesta Vercel/Railway, sin URLs ni evidencias reales.
10. El usuario consideró que los primeros mockups eran «sencillos y sin vida»; aportó dos archivos TXT con componentes React de navbar liquid glass y dashboard glassy.
11. Se generaron cuatro mockups desktop de alta fidelidad (administrador, propietario detallado, mecánico, login) y uno móvil; usuario aprobó la dirección visual general.
12. Solicitó **simplificar el dashboard de propietario**; se generó nuevo mockup con solo información vital y se reservaron gráficas y tecnicismos para admin/mecánico. Esta es la dirección final del cliente.
13. Confirmó «vamos a utilizar esos mockups»; existe una versión Word con la selección de mockups.
14. Preguntó por conexión con computadora del vehículo, mostró Autel e investigó OBD-II, USB/COM y lectura con Node.
15. Indicó que **no tiene adaptador**. Se discutieron opciones y un script de prueba; no hay lectura real.
16. Ahora solicita migrar **toda esta conversación con sus archivos** a otro chat/cuenta, por lo que se creó este paquete.

## 14. Pendientes y orden recomendado de trabajo

**Prioridad inmediata (anteproyecto/documentos):**
- Completar datos reales de portada y verificar documento de 38 páginas antes de entrega.
- Ajustar la sección de diseño para la última variante de propietario; decidir navbar único y adaptar móvil; revisar todas las pantallas/8 agentes, roles, errores, consentimiento y baja.
- Confirmar libro de marca final y cumplimiento de todas las partes del documento oficial.
- Revisar RF/HU/RNF contra prototipos y alcance real para no prometer inventario, OAuth ni telemetría no requerida.
- Cerrar DER normalizado y diccionario de datos; después scripts de esquema/seed.
- Plan de producción: confirmar proveedor por componente, límites/costos vigentes y posterior evidencia real con URL pública.

**Implementación obligatoria para evaluación:**
- Monorepo, autenticación JWT/bcrypt/roles; CRUD usuarios/vehículos/servicios/solicitudes/citas/presupuestos/órdenes; flujo end-to-end; 8 agentes, NHTSA, 3 workflows, pruebas; política y baja; GitHub con ramas; deploy público.
- Verificar primero autenticación/SQL y ciclo de orden antes de añadir extras.
- Probar que la web pública responde con backend/SQL/n8n/IA en demostración.

**Solo después de los requisitos:**
- Elegir hardware OBD-II según carro real y disponibilidad. Probar lector local y, de funcionar, integrarlo al módulo mecánico; mantener modo simulación claramente marcado.

**NO afirmar terminados:** ningún repo MyCar implementado, SQL aplicado, 8 agentes conectados, workflows exportados, sitio público ni OBD conectado está evidenciado en esta conversación. Si en la nueva cuenta se adjuntan repositorios/archivos posteriores, revisar su estado real y actualizar este resumen.

## 15. Convenciones de cooperación con la nueva IA

- Tratar los DOCX de FWD como normas exigibles, no usar estándares externos para contradecirlos.
- Preservar marca MyCar y el alcance de un taller.
- Antes de editar documentos, inspeccionar las versiones existentes; no rehacer de cero sin motivo.
- No inventar datos personales, correos, claves, URLs, nombres académicos ni pruebas.
- Distinguir diseños conceptuales de código funcional o telemetría real.
- Para los mockups, mantener colores MyCar y UX cliente simple, admin/mecánico técnicos.
- Entregar artefactos descargables editables cuando se pidan, con estructura y comprobación visual.
- Priorizar el cronograma al 03/12, 09/12 y 15/12 y dar visibilidad a riesgos reales.
