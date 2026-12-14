# Cotejo de MyCar contra la guía oficial FWD

**Corte de evidencia:** 12 de diciembre de 2026  
**Guía cotejada:** *Proyecto Final Full Stack — Enunciado oficial y requerimientos técnicos, FWD Costa Rica, noviembre de 2026* (`Proyecto_Final_FullStack_FWD (1).docx`).  
**Propósito:** registrar lo que se puede demostrar con los archivos y el código de esta rama. “Parcial” y “pendiente” no se deben presentar como funcionalidades completas.

## Entregables académicos

| Criterio de la guía | Evidencia encontrada | Estado / trabajo restante |
| --- | --- | --- |
| Anteproyecto con portada, índice, introducción, desarrollo, objetivo general y 3–6 objetivos específicos | `docs/entregables/MyCar_Anteproyecto_FWD_2026.docx` y `.pdf`; versión actualizada `MyCar_Anteproyecto_FWD_2026-12-12.docx` y `.pdf`; conserva la portada del 30/11 e incorpora el corte y reglas vigentes | **Documentado.** La versión 12/12 mantiene la portada inicial y agrega historias, estado del producto y cronograma sin alterar la fecha histórica de presentación. |
| Requerimientos funcionales y no funcionales numerados | Secciones 4 y 5 del anteproyecto; catálogo base `docs/MYCAR_REQUISITOS.md`; [matriz inicial de trazabilidad](MATRIZ_TRAZABILIDAD_EVIDENCIA_2026-12-12.md) | **Parcial.** La matriz conecta los 23 RF y 11 RNF base con módulos, pruebas existentes y brechas; RF-MKT-01 se registra como extensión. Falta adjuntar evidencias reproducibles para cada criterio y confirmar cobertura completa. |
| Historias de usuario con criterios, prioridad/estimación y requisitos relacionados | Sección 5 conserva ocho historias iniciales; anexo 11.1 de la versión 12/12 amplía criterios verificables y añade HU-09 como extensión de Marketplace | **Documentado.** Las nueve historias incluyen rol/acción/beneficio, aceptación, prioridad, estimación y referencias. La extensión Marketplace queda separada del conteo académico base de 23 RF y 11 RNF. |
| Cronograma por fecha y día hacia avances del 3/12 y 9/12 | Sección 8 y anexo 11.3 de la versión 12/12 | **Documentado con límite explícito.** La tabla contiene fecha, día, actividad, RF/HU, entregable y estado al corte; las fechas de los avances proceden de la guía. La evidencia disponible no confirma que las exposiciones se hayan presentado. |
| Mockups de todas las pantallas, cada módulo y agente, con escritorio y móvil | `docs/entregables/MyCar_Mockups_Actuales_2026.pdf` y capturas de evidencia | **Parcial.** La colección es representativa. Falta la matriz completa de propietario, mecánico y administrador; estados vacíos/error/carga; los agentes e integraciones; y variantes móviles. |
| Libro de marca: concepto, versiones de logo, construcción/protección, color/tipografía, iconografía, fotografía, voz, usos incorrectos y aplicaciones | `docs/entregables/MyCar_Libro_de_Marca_2026.pdf`; créditos en `docs/CREDITOS_VISUALES.md` | **Parcial.** Revisar explícitamente retícula y área de protección, versiones positivo/negativo/secundarias y aplicaciones finales. No afirmar cobertura total hasta comprobar cada lámina. |
| Diagrama entidad-relación con entidades, atributos, claves y cardinalidades; diccionario de datos | `docs/diagrams/MyCar-ER.drawio`, `docs/DER_DICCIONARIO_POSTGRESQL_2026-12-12.md`, migraciones SQL | **Conciliación técnica hecha:** los 36 nombres de entidades del diagrama coinciden con el esquema consultado; el diccionario generado documenta 36 tablas, 310 columnas, 62 FK y 83 CHECK, con RLS 36/36. Falta inspección humana final de la legibilidad y de cada cardinalidad gráfica en draw.io. |

## Requisitos técnicos y funcionales

| Criterio de la guía | Evidencia encontrada | Estado / límite comprobable |
| --- | --- | --- |
| React en frontend; Node.js + Express en backend; SQL relacional | `frontend/`, `backend/server.mjs`, `backend/postgres.mjs`; Supabase PostgreSQL como destino relacional aceptado | **Implementado en la rama.** La revisión y aprobación del PR todavía están pendientes; la Preview no es producción. |
| Contraseñas con bcrypt y JWT secreto/expiración en entorno | `backend/auth.mjs`, middleware y plantillas `backend/.env.example`, `backend/.env.postgres.example`; exclusiones en `.gitignore` | **Implementado en local.** Los archivos reales de entorno no forman parte del ZIP ni deben compartirse. La configuración de cada entorno de hosting debe verificarse por separado. |
| Acceso por rol visible en frontend y autorización obligatoria en backend | Rutas/middlewares del backend y paneles por rol | **Implementado en código con pruebas locales.** No equivale a una auditoría de penetración ni a verificación productiva. |
| Separación de rutas, validación, controladores, modelos y servicios | Estructura `backend/`, validaciones y servicios por dominio | **Implementada en la rama.** Revisar el árbol de archivos y contratos de cada módulo durante la defensa. |
| Al menos 8 agentes de IA funcionales en `services` | `docs/AI_INTEGRATION.md`; agentes por rol usan el gateway del chat | **Parcial.** Hay rutas de asistencia por función/rol, pero no ocho servicios independientes completos. OpenAI requiere clave de servidor en el entorno; investigación y RAG dependen de fuentes y configuración. |
| Al menos una API externa real, consumida desde backend con errores y timeout | `backend/hacienda.mjs`, `backend/vin.mjs`, `backend/plate-lookup.mjs`; `docs/HACIENDA_API.md`, `docs/VIN_UI_2026-12-06.md`, `docs/CONSULTA_PLACA_2026-12-08.md` | **Integración presente; evidencia de producción parcial.** Hacienda/VIN consultan servicios externos desde el backend. La consulta de placas usa sandbox/demo y no devuelve titularidad real. No usar ese sandbox como evidencia registral. |
| Tres workflows n8n exportados, descritos y ejecutados | WF-01/02/03 exportados, importados y ejecutados en n8n local aislado, con solicitudes HTTP verificadas; `docs/evidence/n8n-workflows-local-2026-12-14.json` | **Parcial.** Falta validación de planes preventivos, avisos con datos reales y activación programada en producción. |
| Login y registro o alta interna por administrador | Pantallas y rutas de autenticación en `frontend/` y `backend/auth.mjs` | **Implementado y cubierto por QA local.** La Preview pública no reemplaza la prueba de los flujos completos con cuentas de cada rol en producción. |
| Pruebas unitarias de lógica principal | `npm test`, suite Node test | **Verificado en la rama actual:** 75/75 pruebas pasan. La suite no prueba automáticamente todos los proveedores externos, teléfono físico ni hardware. |
| GitHub con ramas y pull requests | Rama `feat/supabase-migration`; PR [#3](https://github.com/Dumani01/mycar/pull/3), descripción detallada | **Trazabilidad disponible.** El PR sigue abierto y no fusionado al corte; no presentar la rama como versión estable de `main`. |
| Privacidad, términos y proceso de eliminación | `docs/PRIVACIDAD_2026-12-06.md`; consentimiento versionado y solicitudes de privacidad en código | **Parcial.** Hay recepción y revisión de solicitudes; la ejecución final de rectificación/baja, excepciones de retención y purga automática siguen abiertas. La purga permanece apagada. |

## Entrega reproducible y despliegue

| Criterio / evidencia | Estado |
| --- | --- |
| ZIP fuente con plantillas de configuración y exclusión de secretos | Incluido en `docs/entregables/MyCar_Codigo_Fuente_2026-12-14.zip`; cuenta con `PACKAGE_INFO.txt`, `MANIFEST.sha256` y checksum SHA-256 externo. |
| Instalación limpia, pruebas y build | Reproducidos desde extracción temporal limpia: `npm ci`, `npm test` (73/73), `npx tsc --noEmit` y `npm run build`. |
| Vercel | La [Preview del commit `1b70c0b`](https://mycar-hxj03xfos-dumani.vercel.app/) respondió `/api/health` con base conectada y `/api/chat/status` con OpenAI configurado. Hay 15 variables Secret solo en esa rama. Falta respuesta autenticada, recorrido por roles, producción, backup y rollback. PR abierto. |
| Demostración | Preparar una cuenta de prueba por rol y usar datos de prueba. Evitar mostrar secretos, titulares consultados, credenciales o datos personales. Confirmar previamente la conectividad del entorno que se vaya a presentar. |

## Orden de cierre recomendado

1. Completar evidencias reproducibles para cada RF/RNF usando la matriz inicial `docs/MATRIZ_TRAZABILIDAD_EVIDENCIA_2026-12-12.md`; el cronograma y las historias ya están documentados en la versión 12/12.
2. Inspeccionar visualmente todas las cardinalidades y la legibilidad del DER en draw.io.
3. Completar la matriz visual de mockups por rol, pantalla, estado, agente e integración en móvil y escritorio.
4. Revisar el libro de marca contra todos los elementos exigidos por la guía.
5. Mantener explícitos como pendientes los datos validados de WF-01, la operación productiva de n8n, ocho servicios de agente independientes, consulta registral real y baja efectiva mientras no haya evidencia nueva.
6. Revisar y decidir el PR #3; no confundir una Preview lista con despliegue de producción.

## Referencias del repositorio

- [Estado de fases](ESTADO_FASES_2026-12-12.md)
- [Paquete académico y pasos de entrega](ENTREGA_LUNES_2026-12-14.md)
- [Requisitos MyCar](MYCAR_REQUISITOS.md)
- [Integración de IA](AI_INTEGRATION.md)
- [Migración a Supabase](MIGRACION_SUPABASE_2026-12-09.md)
- [Privacidad](PRIVACIDAD_2026-12-06.md)
