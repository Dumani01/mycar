# Verificación del flujo completo del taller

6 de diciembre de 2026, Costa Rica. **Fase 2.3: flujo funcional verificado en local.** No equivale a despliegue, cierre académico ni certificación global de accesibilidad o seguridad.

## Resultado reproducible

`npm run verify:workshop-ui`: **workshop1796607142384 PASS**, cuatro servicios nuevos completos, cada uno con dos versiones de presupuesto y un único historial SQL. Cuentas QA identificables, sin modificar vehículos o servicios anteriores.

| Ancho | Tema | Moneda aprobada | Subtotal | IVA por partidas | Total |
| --- | --- | --- | --- | --- | --- |
| 1440 px | Oscuro | CRC | 2250,00 | 292,50 | 2542,50 |
| 1440 px | Claro | USD | 4,50 | 0,59 | 5,09 |
| 390 px | Oscuro | CRC | 2250,00 | 292,50 | 2542,50 |
| 390 px | Claro | USD | 4,50 | 0,59 | 5,09 |

Los importes son datos QA de catálogo, no precios recomendados al taller. USD y CRC se registran por separado, sin conversión. El IVA se redondea por partida: en USD, 0,26 + 0,26 + 0,07 = 0,59. El servidor calcula el desglose y los totales.

## Acciones verificadas desde la página

1. Acceso real con las cuentas de administrador, propietario y mecánico. El bootstrap inicial de administrador y el registro de dos propietarios se preparan por API; no se atribuye cobertura visual a ese registro.
2. Administrador crea el mecánico desde Equipo y tres entradas de catálogo: servicio con duración, repuesto y mano de obra; precios CRC/USD independientes.
3. Propietario registra un vehículo por placa, con datos declarados; solicita un servicio y horario desde el garaje. La búsqueda es en la cuenta, sin consulta registral externa.
4. Administrador confirma y prepara una propuesta con tres partidas. El formulario parte de CRC y permite seleccionar USD.
5. Propietario rechaza con comentario. Administrador envía v2; v1 permanece rechazada. Propietario aprueba v2.
6. Administrador asigna al mecánico creado. Mecánico inicia; un intento de solicitar cierre sin checklist/observaciones se rechaza.
7. Mecánico completa checklist y observaciones, guarda y recarga. Los datos permanecen. Presenta el trabajo para cierre.
8. Administrador cierra. Propietario ve el historial incluso después de salir e iniciar sesión nuevamente.

La prueba compara además el historial con MySQL, repite el cierre por API y exige exactamente una fila de mantenimiento. Un segundo propietario no ve las órdenes del primero ni puede leer sus presupuestos. Se guardan doce capturas de presupuesto, ejecución e historial; no contienen las credenciales de QA.

## Fallo corregido

`ServerWorkOrders` antes conservaba órdenes antiguas si fallaba su recarga, sin reintento visible. Un inicio guardado podía coexistir con la tarjeta todavía asignada y controles habilitados.

Ahora distingue errores de consulta de los errores de una acción. Mientras el listado no esté vigente bloquea cambios, checklist y cierre, y ofrece **Reintentar órdenes**. Un éxito de escritura no afirma que el listado se actualizó hasta obtenerlo. Un error en la primera consulta muestra **Órdenes sin comprobar**; no se presenta como lista vacía.

La prueba provoca ambos fallos con respuestas 503: después de iniciar y en la primera consulta de otro propietario. Comprueba bloqueo, mensaje y recuperación sin duplicar la operación. La autorización y transiciones siguen comprobándose en el servidor.

## Evidencia y límites

- [Resultado y capturas](evidence/workshop-2026-12-06/result.json).
- `scripts/verify-workshop-ui.mjs`: prueba persistente reproducible sobre MySQL de desarrollo y Chrome headless.
- `npm test`: 47/47 PASS; `npm run build`: PASS. Detector Impeccable sobre los cambios: sin hallazgos estáticos; revisión de capturas realizada.
- Agenda y adicionales conservan sus pruebas de concurrencia, permisos, caducidad e idempotencia: `AGENDA_Y_SESIONES_2026-12-05.md` y `ADICIONALES_2026-12-06.md`.

La fase 2.3 cierra el flujo transaccional definido en su criterio, con esquema y autorización disponibles. **2.2 sigue abierta** por recuperación por correo y otras funciones de identidad; su cierre global no se deduce de las sesiones usadas en este ensayo. Prevención según manuales, n8n/notificaciones externas, RAG, privacidad/retención y despliegue mantienen sus fases respectivas. Tampoco se afirma que todo el dashboard consulte SQL: el resumen conserva secciones locales.

Las capturas a 390 px son una prueba de ancho en escritorio, sin teléfono físico. La auditoría integral de teclado, lector, contraste y zoom sigue en 4.1; se observó que los importes dorados en tema claro necesitan revisión de contraste. El cambio de este incremento conserva la paleta y los estilos existentes.
