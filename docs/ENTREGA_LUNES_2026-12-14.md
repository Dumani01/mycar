# MyCar — paquete académico de entrega

**Actualizado:** 13 de diciembre de 2026 · **Entrega prevista:** lunes 14 de diciembre de 2026.

## Contenido que debe acompañar el código

- Anteproyecto inicial FWD en PDF y DOCX: `docs/entregables/MyCar_Anteproyecto_FWD_2026.*`.
- Versión académica actualizada al 12/12 en PDF y DOCX: `docs/entregables/MyCar_Anteproyecto_FWD_2026-12-12.*`; incluye criterios ampliados de nueve historias, un estado por historia y el plan con evidencia verificable.
- Mockups basados en la interfaz actual: `docs/entregables/MyCar_Mockups_Actuales_2026.pdf`.
- Libro de marca: `docs/entregables/MyCar_Libro_de_Marca_2026.pdf`.
- Referencia de interfaz: `docs/entregables/MyCar_Referencia_Interfaz_Actual.png`.
- Diagrama ER: `docs/diagrams/MyCar-ER.drawio`; diccionario histórico MySQL: `docs/DER_DICCIONARIO.md`; diccionario vigente del esquema PostgreSQL: `docs/DER_DICCIONARIO_POSTGRESQL_2026-12-12.md`.
- Catálogo de requisitos base y extensión Marketplace en `docs/MYCAR_REQUISITOS.md`; matriz inicial de trazabilidad por módulo/prueba/estado en `docs/MATRIZ_TRAZABILIDAD_EVIDENCIA_2026-12-12.md`.
- Cotejo de la guía oficial FWD, criterio por criterio: `docs/COTEJO_GUIA_FWD_2026-12-12.md`.

La versión 12/12 conserva la portada y fecha del anteproyecto inicial, y deja identificado qué exposiciones no se pueden verificar con evidencia del repositorio. Sus mockups siguen siendo una selección representativa de la página actual; la rúbrica pide todas las pantallas por rol, agentes, integraciones y variantes móviles. No presentar esta selección como cobertura completa.

## Implementado y verificado

- Frontend React/Vite/TypeScript; backend Express; identidad propia con bcrypt/JWT, roles y titularidad.
- Flujo local de vehículo, kilometraje, cita, presupuesto, aprobación, orden, adicionales, cierre e historial.
- Datos activos migrados a Supabase PostgreSQL: 36 tablas, 310 columnas, 62 FK, 83 CHECK, RLS en 36/36; 1.482 registros comparados campo a campo antes del cambio.
- En la revisión del 14/12: `npm test` 75/75 y `build:vercel` PASS en la rama. La extracción limpia del corte anterior pasó 74/74; el ZIP regenerado registra el commit actual y requiere repetir esa instalación limpia antes de atribuirle la nueva cifra. La prueba real anterior mantuvo 9/9 grupos API QA aislados PASS.
- CRM, privacidad/reportes, marketplace y biblioteca RAG tienen incrementos locales documentados.

## Paquete fuente reproducible

ZIP actual: [`MyCar_Codigo_Fuente_2026-12-14.zip`](entregables/MyCar_Codigo_Fuente_2026-12-14.zip). El commit fuente queda registrado en `PACKAGE_INFO.txt` dentro del archivo.

Su checksum vigente está en el archivo `.zip.sha256` junto al ZIP.

La extracción limpia se instaló con `npm ci`; pasaron `npm test` (74/74), TypeScript y `npm run build`. El CRC y las 374 entradas del manifiesto se cotejaron contra el checksum vigente. La instalación informó cero vulnerabilidades conocidas. Contiene los recursos PNG y WebP usados por la interfaz; excluye secretos, archivos locales, `node_modules` y bundles de build. Conserva el anteproyecto inicial con fecha 30/11 y añade la versión 12/12 y el cotejo FWD, sin presentar la propuesta inicial como si se hubiese escrito después.

## Pendiente o con evidencia limitada

- Sin producción Vercel confirmada. La [Preview del commit `1b70c0b`](https://mycar-hxj03xfos-dumani.vercel.app/) respondió con SQL conectado y OpenAI configurado; falta un recorrido autenticado completo.
- PR #3 permanece abierto, no fusionado.
- El sandbox de placas devuelve datos DEMO; no se validó una consulta real de titularidad.
- El RAG es léxico y no tiene manuales reales aprobados ni generación con citas verificada.
- El proveedor del chat está configurado en la Preview y una llamada mínima a Responses API desde local respondió HTTP 200; falta la conversación autenticada completa en la Preview.
- Los ocho agentes independientes no están completos. n8n tiene tres workflows exportados y ejecutados en local contra una API simulada; faltan planes preventivos validados y ejecución productiva verificable.
- La vista OBD-II no tiene lecturas reales; requiere hardware compatible.
- Accesibilidad integral, pruebas en teléfono físico, pentest, respaldo/rollback y moderación del marketplace siguen abiertos.
- Purga automática de privacidad apagada hasta definir excepciones/procedimiento.
- El cotejo de la guía está documentado en `docs/COTEJO_GUIA_FWD_2026-12-12.md`; la trazabilidad inicial queda en `docs/MATRIZ_TRAZABILIDAD_EVIDENCIA_2026-12-12.md`. Completar las evidencias reproducibles de cada criterio. El DER y el inventario técnico se conciliaron con 36 tablas PostgreSQL; falta inspeccionar visualmente todas las cardinalidades en draw.io. Los mockups actuales son representativos y no cubren todas las pantallas, agentes, estados e integraciones en móvil.

## Pasos de reproducción

```powershell
npm ci
npm test
npx tsc --noEmit
npm run build
npm run dev
```

La interfaz inicia sin secretos. Para API autenticada se requieren variables locales privadas en `backend/.env` y `backend/.env.postgres`; usa las plantillas `backend/.env.example` y `backend/.env.postgres.example`. Ningún secreto se requiere para construir la interfaz. No ejecutes scripts de migración o integración contra datos productivos.

Para levantar la API local con credenciales configuradas, en una terminal ejecuta `npm run api`; en otra `npm run dev`. La página queda disponible en `http://127.0.0.1:5173/`.

## Nota de integridad

El archivo de entrega fuente debe excluir `.env`, credenciales, `.migration-private`, `.codex`, `.impeccable`, `node_modules`, logs, copias de base de datos y datos personales. Su manifiesto SHA-256 se genera al producir el ZIP y se valida después de extraerlo. No incluye usuarios ni contraseñas.
