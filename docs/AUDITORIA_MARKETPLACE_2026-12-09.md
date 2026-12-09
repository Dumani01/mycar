# Auditoría y corrección del marketplace · 9/12/2026

## Respaldo y alcance

Árbol inicialmente limpio. Punto de recuperación: `afdf64693a637cdcf54b94db1bced075b2b89898`, referencia local `backup/marketplace-audit-2026-12-09`. Se confirmaron los cuatro hallazgos del documento recibido: truncamiento en 100 registros, Promise.all acoplado, N+1 fotos y README incompleto.

## Cambios

- `backend/marketplace.mjs`: lista privada con paginación y fotos por lote. Filtro de vendedor autenticado conservado. Sin migración nueva.
- `frontend/src/Marketplace.tsx`: garaje y publicaciones con peticiones, errores, cargas y reintentos independientes; Cargar más, bloqueo de peticiones duplicadas y descarte de respuestas obsoletas. Un fallo posterior conserva anuncios visibles. El garaje disponible permite preparar borradores aunque fallen publicaciones; una falla del garaje no bloquea editar anuncios existentes.
- `database/README.md`: secuencia completa 001–012, comandos de cliente MySQL SOURCE para 011/012, alternativa Workbench y variables de activación posteriores.
- `tests/marketplace-pagination.test.ts`: cuenta de 105 anuncios, fechas iguales, límites, vacío, aislamiento y conteo de lotes.
- `scripts/verify-marketplace-audit.mjs`: prueba repetible con SQL real y navegación UI; solo crea registros QA retirados, sin venta real. Conserva los datos sintéticos para inspección.

## Contrato privado

`GET /api/marketplace/mine?offset=0&limit=24`. Offset entero 0–2147483647; limit 1–100, por defecto 24. Arrays, negativos, decimales y límites inválidos: HTTP 400. Orden `updated_at DESC,id DESC`. Respuesta: `{listings,total,offset,limit,hasMore,nextOffset}`. `nextOffset=null` indica final. Las fotos mantienen `{id,position,width,height}`, orden por posición; anuncios sin fotos devuelven `photos:[]`. Una consulta de fotos por página no vacía, ninguna si está vacía.

La UI acumula páginas de 24 y elimina IDs repetidos defensivamente. Tras crear, editar, retirar, pausar, vender o cambiar fotos, invalida peticiones pendientes y vuelve a la primera página actualizada; los resultados restantes se recorren otra vez con Cargar más. No se añadió borrado de anuncios: se conserva la retirada existente. La estabilidad entre páginas se garantiza con datos sin cambios; al tratarse de offset, cambios concurrentes en updated_at pueden desplazar filas. No es una instantánea del catálogo.

## Validación ejecutada

- `npm test`: 63 pruebas PASS.
- `npm run build`: TypeScript y Vite PASS; permanece aviso previo de paquete JavaScript superior a 500 kB.
- `npm run verify:marketplace-audit`: PASS `marketaudit1796827509064`, 105 registros con la misma fecha; cinco páginas y consultas de fotos `[1,1,1,1,1]`, final correcto y sin repeticiones/omisiones. Garaje fallido/publicaciones disponibles, publicaciones fallidas/garaje disponible, fallo posterior con lista conservada, reintento y doble clic sin petición duplicada. 1440/390, claro/oscuro, sin errores de página ni desbordamiento horizontal.
- `npm run verify:marketplace-ui`: PASS `marketui1796827487459`, cuatro recorridos de creación, fallo de guardado conservando formulario, fotos, vista previa/publicación, catálogo, pausa y vendido.
- `npm run verify:recovery`: PASS en instancia independiente, secuencia 001–012, respaldo/restauración y comparación de estructura/datos, con login/garaje restaurados. Evidencia compacta: `database/evidence/recovery-marketplace-audit-2026-12-09.json`.

Una primera ejecución de QA UI falló al localizar por nombre exacto un selector cuyo label incluye opciones; se corrigió el localizador del test y la segunda ejecución completa pasó. No fue un fallo del flujo de la aplicación.

Sin cierre de moderación, conservación ni despliegue público: siguen pendientes fuera de estos cuatro hallazgos. Las pruebas en Chrome automatizado no equivalen a auditoría WCAG integral ni teléfono físico.

Revisión Impeccable: disposición ship al alcance de cargas, reintentos y paginación, sin correcciones materiales. Capturas de errores en las cuatro variantes y catálogo revisadas; control Cargar más revisado en código y recorrido funcional. Se conservaron los archivos de diseño existentes. Trello: tarjeta 5.1 actualizada con checklist F1–F4 4/4 y comentario de evidencia; los pendientes globales siguen abiertos.
