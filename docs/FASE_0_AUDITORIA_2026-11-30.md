# Fase 0 — inventario y línea de base de MyCar

Fecha: 30 de noviembre de 2026. Esta auditoría describe el checkout local `outputs/mycar` y el repositorio público `Dumani01/mycar` en el momento de la revisión. No convierte la interfaz local en una aplicación de producción.

## 0.1 Fuentes y trazabilidad

| Fuente | Ubicación o procedencia | Verificación | Uso |
| --- | --- | --- | --- |
| Enunciado oficial FWD | `C:/Users/HP8CZ/Downloads/Proyecto_Final_FullStack_FWD (1).docx` | Leído directamente el 29/11 y contrastado el 30/11 | Stack, anteproyecto, 8 agentes, API externa, 3 workflows, pruebas, Git, privacidad y avances 03/12 y 09/12 |
| Plan de producción FWD | `C:/Users/HP8CZ/Downloads/Plan_de_Produccion_FWD.docx` | Leído directamente el 30/11 | URL pública y 18 apartados del plan de producción |
| Contexto maestro y prompt de continuidad | `Downloads/CONTEXTO_MAESTRO_MYCAR (1).md` y `PROMPT_CONTINUIDAD_MYCAR (1).md` | Disponibles y leídos | Historia de decisiones; no prueba de implementación |
| Requisitos MyCar | `docs/MYCAR_REQUISITOS.md` | Leído | 23 RF, 11 RNF, 8 HU iniciales; inventario de producto propuesto, no numeración de FWD |
| Plan y tablero | `docs/PROMPT_MAESTRO_Y_PLAN_MYCAR.md`, [Trello](https://trello.com/b/SjD3GAOY/mycar) | Plan y estructura de 20 subfases creados el 29/11 | Seguimiento del trabajo |
| Anteproyecto | `docs/MyCar_Anteproyecto_FWD_2026.pdf` y `.docx` | PDF de ocho páginas, portada corregida y renderizada | Borrador académico; faltan mockups completos y marca final |
| Código local | `frontend/`, `backend/`, `tests/` | Compilación y pruebas del 30/11 | Evidencia funcional de interfaz local y chat gateway |
| Repositorio remoto | [GitHub Dumani01/mycar](https://github.com/Dumani01/mycar) | Rama `main` con un solo commit y README al 30/11 | Destino de control de versiones; aún no contiene la app local |
| Video del jefe de curso | `C:/Users/HP8CZ/Downloads/WhatsApp Video 2026-11-29 at 5.23.49 PM.mp4` | Archivo presente (899745 bytes); contenido audiovisual aún sin extraer | Pendiente de revisar antes de atribuir decisiones al profesor |
| Mockups originales | Citados en el contexto de migración | No encontrados en este checkout | Pendientes de recuperar o rehacer; las capturas del navegador son referencia actual |

El documento antiguo `MYCAR_REQUISITOS.md` afirma que las guías FWD no se habían inspeccionado y describe azul/cian. Esas frases corresponden a su versión del 26/11: las dos guías ya fueron leídas y la paleta aprobada actualmente es negro/dorado. `ESTADO_ENTREGA.md` y `README.md` también contienen variantes de interfaz sustituidas. Las decisiones visuales vigentes se comprueban contra el código y la página en vivo.

### Contraste con el enunciado FWD

El curso permite elegir el giro de negocio. MyCar eligió un solo taller y tres roles. El enunciado exige React, Express, SQL relacional, bcrypt, JWT, ocho agentes de IA accesibles según rol, API externa real, tres workflows n8n, pruebas, GitHub con ramas, gobernanza de datos, anteproyecto y plan de producción. El enunciado no prescribe los 23 RF de MyCar ni que OBD-II sea obligatorio; estos son decisiones de alcance del proyecto. OBD-II permanece experimental y de solo lectura.

La fecha de entrega del anteproyecto proporcionada por Bernny es **30/11/2026**. El enunciado oficial indica primer avance **03/12/2026** y segundo avance **09/12/2026**. La exposición del **15/12/2026** figura en el contexto previo, pero no se encontró como hito en las secciones revisadas del enunciado; confirmar con el profesor.

### Estado de los requisitos del producto

| Requisitos | Estado verificado | Evidencia y falta principal |
| --- | --- | --- |
| RF-01 a RF-03 | Interfaz solamente | Formularios de acceso sin autenticación, recuperación ni roles de servidor |
| RF-04 a RF-05 | Flujo local | Vehículos y kilometraje declarado en `localStorage`; sin titularidad validada por servidor |
| RF-06 | Pendiente | VIN manual; NHTSA no conectado |
| RF-07 a RF-16 | Flujo local | Solicitud, confirmación, presupuesto, decisión, asignación, checklist, cierre e historial en `domain.ts`; sin API ni SQL |
| RF-17 | Interfaz y chat parcial | Ocho agentes descritos en la UI; no hay ocho servicios independientes en backend |
| RF-18 a RF-20 | Pendiente | Workflows n8n identificados; sin exportaciones ni ejecución real |
| RF-21 a RF-22 | Interfaz local | Perfil, solicitudes de privacidad, indicadores y logs locales; políticas y auditoría productivas pendientes |
| RF-23 | Pendiente experimental | No se encontró conexión con adaptador OBD-II; no presentar simulación como lectura real |
| RNF-01 a RNF-03 | Pendiente | Sin bcrypt/JWT, controles de servidor ni esquema SQL aplicado |
| RNF-04 a RNF-05 | Parcial | Responsive y controles accesibles presentes; faltan pruebas visuales y de accesibilidad sistemáticas |
| RNF-06 | Pendiente | Fallback del chat local, pero VIN externo no implementado |
| RNF-07 a RNF-08 | Parcial | React/Express y 17 pruebas actuales; falta arquitectura completa y pruebas de permisos/API |
| RNF-09 a RNF-11 | Pendiente o por definir | Sin URL pública ni umbrales de rendimiento; protección y retención de datos sin política final |

## 0.2 Decisiones funcionales aún abiertas

La interfaz actual codifica transiciones `solicitada → confirmada → presupuestada → aprobada → asignada → en_proceso → lista → cerrada`, con caminos a `cancelada` y `rechazada`. Son reglas de prototipo y requieren revisar reprogramación, presupuesto rechazado, cambios después de aprobar y cierre. No fijar moneda, impuestos, disponibilidad, duración, notificaciones externas, retención ni metas de rendimiento por inferencia. El esquema SQL debe admitir estas decisiones sin inventar importes o plazos.

## 0.3 Línea de base técnica y visual

| Comprobación | Resultado del 30/11 |
| --- | --- |
| Página local | `http://127.0.0.1:5173/` respondió HTTP 200 y se inspeccionó en el navegador |
| Compilación | `npm run build` completó TypeScript y Vite; JS principal 409.36 kB antes de gzip |
| Pruebas | `npm test`: 17 aprobadas, 0 fallidas; cubren chat local y transiciones del dominio |
| Git local | Inicializado y conectado al remoto el 30/11; rama `develop` basada en `origin/main`, aún sin publicar código |
| GitHub | `main` contiene README solamente; app local aún no versionada allí |
| Backend | Express para chat; sin API completa del taller |
| Persistencia | `localStorage` con clave `mycar-demo-v1`; conservar los datos del navegador, incluido el segundo vehículo registrado por el usuario |
| Vehículos | En el navegador se verificó un Corolla 2022 y un Mitsubishi Mirage 2014; el botón siguiente cambia selección, foto acreditada y especificaciones juntas |
| Diseño | Tema negro/dorado, Navbar2, panel de propietario sencillo y MyCar AI visibles. Capturas verificadas a 390 y 1440 px: ancho del documento igual al viewport, sin desbordamiento. Teclado y contraste completos pendientes |

### Defectos y riesgos ordenados

1. **Bloqueante académico:** el código local aún no está publicado en GitHub; la rama local `develop` ya parte del commit remoto y debe recibir una versión revisada antes de publicarse.
2. **Bloqueante funcional:** la API del taller, SQL, autenticación y permisos no existen; no introducir datos personales reales en la interfaz local.
3. **Dependencia de diseño de datos:** reglas de agenda, dinero y retención abiertas; resolverlas o modelarlas configurables antes de cerrar migraciones.
4. **Entrega del anteproyecto:** el PDF carece de los mockups completos exigidos por FWD y el logo final aprobado.
5. **Documentación desactualizada:** README y documentos de estado describen componentes visuales ya reemplazados; corregirlos al versionar la primera línea base.
6. **Verificación pendiente:** accesibilidad completa. La inspección visual móvil/escritorio se hizo a 390 y 1440 px, y el cambio de vehículo se comprobó en el navegador sin alterar los datos guardados. Una primera captura móvil con Edge CLI estaba recortada por la herramienta; la repetición con viewport real descartó un defecto de layout.

### Próximo paso

Actualizar el README a la implementación real, revisar los archivos antes de publicar la rama `develop` y conservar `main` intacta. Después cerrar las decisiones de 0.2 necesarias para SQL y crear el modelo relacional y la API. Mantener Vite en vivo durante las ediciones y verificar cada incremento con compilación, pruebas y recorrido de navegador.
