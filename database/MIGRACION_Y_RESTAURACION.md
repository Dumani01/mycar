# Procedimiento de migración y restauración

Fase 2.1; preparado el 4/12/2026. **Ensayo aislado PASS el 4/12/2026** (recovery1796422152058). Se aplicaron 001–004 en una instancia independiente; se verificó esquema y flujo API, se exportó/restauró el respaldo y se compararon todas las filas de las 24 tablas. Login y garaje con API sobre la restaurada PASS. Restauración SQL de datos QA pequeños: 784 ms; no representa tiempos de producción. La base habitual quedó intacta. Evidencia: [reporte](evidence/recovery-2026-12-04.json).

## Antes de migrar

1. Identificar base y versión del código. Separar usuario de aplicación (DML) y usuario de migración (DDL). No publicar contraseñas, dumps con datos personales ni archivos de configuración.
2. Revisar archivos SQL en orden y registrar sus SHA-256 junto con fecha, versión MySQL, responsable y resultado de cada ejecución. La instalación actual no tiene una tabla de historial de migraciones; no asumir que un archivo ya se ejecutó por estar en el repositorio.
3. Suspender escrituras de la aplicación durante el cambio. Obtener respaldo consistente de estructura y datos con MySQL Workbench Data Export o herramienta administrativa existente. Guardarlo fuera del repositorio, con acceso restringido.
4. Restaurar ese respaldo primero en una base aislada y verificarlo. Un archivo exportado sin restauración comprobada no basta como plan de recuperación.

## Ensayo en base aislada

1. Crear una base vacía separada, con `utf8mb4`; nunca reutilizar `mycar` para este ensayo.
2. Aplicar 001, 002, 003 y 004 una vez, en ese orden. Registrar resultado de cada archivo. MySQL DDL puede confirmar cambios implícitamente; envolver los archivos en una transacción no proporciona rollback de toda la migración.
3. Apuntar una configuración temporal exclusivamente a esa base y ejecutar `npm run verify:schema`. Debe devolver PASS con 24 tablas, 35 relaciones, 22 CHECK activos y seis columnas incrementales.
4. Ejecutar la prueba API/MySQL únicamente allí y conservar el identificador QA. Comparar permisos, reservas y cierre de órdenes con el contrato funcional.
5. Exportar el estado probado, restaurarlo en una segunda base aislada y repetir la comprobación del esquema y la inspección de los registros del ensayo. Registrar tiempos y resultado. Mantener la base habitual intacta.

## Aplicación a una base existente

Aplicar solo migraciones pendientes, después de revisar su esquema real. No volver a ejecutar 001 ni el instalador combinado. Ejecutar cada archivo por separado y detenerse ante el primer error; revisar si el DDL quedó aplicado parcialmente antes de reintentar. El verificador comprueba el estado final, no decide qué migraciones ejecutar ni repara diferencias.

## Reversión

La estrategia inicial es restaurar el respaldo verificado en una base separada y volver a la versión compatible del código. No hay scripts `down` aprobados: eliminar columnas de 002–004 perdería datos y repetir el DDL podría dejar el esquema inconsistente.

Si una migración falla, mantener las escrituras suspendidas, conservar logs sin secretos y comparar el estado real con el respaldo. Validar la base restaurada antes de cambiar la conexión de la app. Conservar la base fallida para análisis en lugar de sobrescribirla. No descartar escrituras posteriores al respaldo sin resolver expresamente su conservación.

## Evidencia del ensayo técnico de 2.1

- Registro de instalación 001–004 en base limpia, hashes y resultados.
- PASS del verificador y recorrido API en esa base.
- Respaldo restaurado en otra base aislada, estructura y datos del ensayo comprobados.
- Prueba de arranque de la versión del código correspondiente y duración observada de recuperación.

El ensayo se reproduce con `npm run verify:recovery` en Windows con MySQL Server 8.0 instalado. Inicia una instancia temporal usando un puerto libre, carpeta `.mysql-recovery*` y credencial aleatoria, y la apaga al finalizar. Guarda dump y configuración solo en esa carpeta ignorada por Git; el informe público contiene resultados y hashes, sin credenciales ni filas. Usa la clave pública RSA local fijada para autenticar sin habilitar su descarga automática. No lee backend/.env ni conecta con MYSQL80. Requiere acceso a Wikimedia Commons para la prueba de fotos. La recuperación de una base de producción debe ensayarse con su tamaño y condiciones reales; este resultado cubre una base QA pequeña.

## Ampliación 005–006 verificada el 5/12/2026

El contrato vigente del verificador y del ensayo incluye CRM y reportes: 27 tablas, 197 campos, 41 relaciones y 30 CHECK. La instalación completa 001–006 y restauración se aprobaron en recovery1796515324809. El informe anterior se conserva como prueba histórica 001–004; la evidencia actual está en `evidence/recovery-crm-reports-2026-12-05.json`. Los procedimientos siguen siendo los mismos; cambian el último archivo aplicado y los recuentos esperados. El ensayo también ejecuta las pruebas CRM y reportes, incluida concurrencia del límite de envíos.

## Ampliación 007–008 verificada el 5/12/2026

El contrato vigente pasa a **29 tablas, 215 campos, 46 relaciones y 35 CHECK**. Aplicar 001–008, en orden, en el ensayo limpio; en una instalación existente aplicar únicamente las pendientes. Las migraciones 007 y 008 crean dos tablas, sin reescribir contraseñas ni citas previas. Aplicar 008 antes de iniciar el nuevo backend: los tokens anteriores sin jti requieren nuevo login.

Ensayo `recovery1796517892389`: instalación, cinco recorridos API/MySQL (flujo principal, CRM, reportes, agenda y sesiones), respaldo consistente, comparación de todas las filas y arranque/login/garaje sobre la restaurada PASS. Las 29 tablas se comparan por hash de filas; la duración observada de restauración SQL fue 889 ms sobre datos QA pequeños. Evidencia: `evidence/recovery-agenda-sessions-2026-12-05.json`. La carpeta temporal con credenciales y dump permanece excluida de Git. El ensayo no conecta con MYSQL80 ni acredita tiempos de producción.
