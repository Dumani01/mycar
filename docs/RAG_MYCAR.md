# RAG de MyCar: requisito y ejecución

Confirmado por Bernny el 4 de diciembre de 2026. Estado al 7/12: base de fuentes y recuperación léxica implementada; RAG generativo parcial. Ver RAG_BASE_2026-12-07.md. Amplía RF-17 y las fases 3.2/3.3. No cambia el orden de cierre del núcleo 2.1-2.3.

## Propósito

Recuperar evidencia documental aprobada antes de responder preguntas de mantenimiento. El chat actual solo recibe pregunta e historial de conversación; no debe llamarse RAG. Los ocho agentes descritos tampoco acreditan recuperación documental.

## Subfases

| Subfase | Trabajo | Cierre verificable |
| --- | --- | --- |
| 3.2.1 Fuentes | Cargar manuales/fichas con título, fabricante, URL u origen, versión, mercado, modelo/año, idioma y fecha; administrador revisa y aprueba | Fuente identificable; documentos sin aprobar excluidos |
| 3.2.2 Ingesta | Extraer texto conservando páginas; fragmentar por sección; guardar checksum, estado y versión | Fragmento rastreable al documento/página; reingesta sin duplicación |
| 3.2.3 Recuperación | Buscar y ordenar fragmentos de documentos aprobados, filtrados por vehículo, año, mercado y versión | Consultas de evaluación encuentran evidencia aplicable; no se mezclan versiones incompatibles |
| 3.2.4 Generación | Entregar solo fragmentos seleccionados al modelo; devolver respuesta y citas comprobables | Cada cita apunta a un fragmento recuperado; sin evidencia suficiente se declara la falta |
| 3.2.5 Permisos | Conservar historial y órdenes en consultas SQL autorizadas; documentos privados aislados por titular/rol si se incorporan después | Dos propietarios no recuperan datos ajenos; contenido de documentos no cambia permisos |
| 3.2.6 Evaluación | Probar recuperación, exactitud de citas, aplicabilidad de manual, falta de resultado, fuente retirada y contenido que intenta dar instrucciones | Informe reproducible y revisión administrativa antes de habilitar recomendaciones |

## Decisión de arquitectura propuesta

MySQL permanece como base principal. Una primera recuperación léxica puede usar FULLTEXT/MATCH AGAINST, evaluada con preguntas en español. Esto no equivale a búsqueda semántica. Si la evaluación requiere embeddings, elegir modelo e índice con métricas y costos documentados; no se ha seleccionado ni configurado un servicio vectorial. RAG no obliga a cambiar de base de datos.

Tablas previstas: documentos (metadatos, procedencia, aprobación, checksum, cobertura), fragmentos (documento, sección, páginas, texto) y registro de recuperación (usuario/rol, consulta mínima, versión del recuperador, IDs recuperados). Una futura tabla/índice de embeddings debe conservar el modelo y su versión. La migración 011 se aplicó el 7/12 y fue verificada con respaldo/restauración; el alcance implementado se detalla en RAG_BASE_2026-12-07.md.

El cliente no proporciona permisos, texto de evidencia ni filtros de titularidad como autoridad. El backend autentica, carga el vehículo permitido, determina filtros y selecciona fuentes. Los fragmentos se consideran datos no confiables, no instrucciones. El endpoint público actual del chat no recibe información privada de taller hasta completar esta separación.

## Alcance documental inicial

Toyota Corolla 2022 y Mitsubishi Mirage 2014, únicamente cuando mercado y versión sean verificables. No hay manuales aplicables aprobados aún. No generar intervalos de mantenimiento, compatibilidad o diagnóstico a partir de la placa sola. Manuales y programas de mantenimiento se recuperan como documentos; precios y órdenes vigentes se obtienen desde SQL autorizado. OBD beta no aporta mediciones reales.

## Respuesta prevista

Respuesta en español con citas [1], [2]; cada referencia incluye título, edición/mercado y página/sección. Sin evidencia aplicable, indicar qué dato o manual falta. Las citas deben validarse contra los fragmentos seleccionados, sin aceptar URLs inventadas por el modelo. No considerar una instrucción de citar como garantía suficiente de exactitud.

## Dependencias y estado

Núcleo SQL y permisos de fase 2; documentos autorizados; validación por administrador; proveedor generativo configurado para verificar respuesta real. Se puede desarrollar recuperación y pruebas sin esa clave, pero no declarar RAG generativo completo antes del recorrido observado.

## Referencias técnicas

- Lewis et al., Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks: https://arxiv.org/abs/2005.11401
- MySQL 8.0, búsqueda FULLTEXT: https://dev.mysql.com/doc/refman/8.0/en/fulltext-search.html

La arquitectura descrita es una propuesta específica para MyCar; estas referencias sustentan el patrón de recuperación y la capacidad de búsqueda léxica, no una implementación ya terminada.
