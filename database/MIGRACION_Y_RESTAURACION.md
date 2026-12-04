# Procedimiento de migración y restauración

Fase 2.1; preparado el 4/12/2026. Procedimiento documentado, **ensayo de instalación limpia y restauración todavía pendiente**. No se ejecutaron cambios DDL ni restauraciones en la base de trabajo al preparar este documento.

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

## Evidencia necesaria para cerrar 2.1

- Registro de instalación 001–004 en base limpia, hashes y resultados.
- PASS del verificador y recorrido API en esa base.
- Respaldo restaurado en otra base aislada, estructura y datos del ensayo comprobados.
- Prueba de arranque de la versión del código correspondiente y duración observada de recuperación.

La verificación de solo lectura realizada sobre `mycar` el 4/12 acredita su estructura actual; no sustituye estas evidencias.
