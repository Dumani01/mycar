# MyCar — conciliación con Trello

Fecha: 1 de diciembre de 2026. Tablero: https://trello.com/b/SjD3GAOY/mycar

Este registro distingue los cambios aplicados en Trello mediante la conexión de ChatGPT del estado comprobado en el código. Los criterios sin evidencia suficiente permanecen abiertos.

## Cambios confirmados en Trello

| Tarjeta | Estado observado tras la edición | Límite |
| --- | --- | --- |
| 0.1 Inventario y trazabilidad | 1/3; dependencia documental marcada | Faltan el video correcto y mockups originales; matriz individual RF/RNF por completar |
| 0.2 Decisiones funcionales | 1/3; movida a **En curso** y descripción actualizada con CRC, USD e IVA del 13 % | Siguen abiertas reglas de agenda, rechazo, reprogramación, vigencia, conversión y retención |
| 0.3 Estado del repositorio y baseline | 3/3, tarjeta completa en **Hecho**; auditoría de fase 0 enlazada; descripción corregida | Cubre la línea de base local, no cierra fases posteriores |
| 1.1 Identidad y sistema visual | 1/3; paleta y pantallas base marcadas | Falta revisión integral de accesibilidad y aprobación explícita del logo final |
| 1.2 Propietario y garaje | 1/3; vehículos de prueba y reglas locales marcados | Falta verificar todos los errores y adjuntar evidencia del recorrido |
| 1.4 Chat y efectos | 1/3; chat local y estados de conexión marcados | Falta cerrar teclado y alternativa sin WebGL con evidencia adjunta |
| 2.1 Modelo relacional | 0/3; descripción corregida de «Pendiente» a «Parcial», con enlaces a DER y migración | Faltan reglas 0.2 y transacciones del negocio probadas |
| 2.2 Identidad y permisos | 1/3; modelo de usuarios y vehículos marcado; descripción y enlaces a código/pruebas actualizados | Login del frontend, empleados y permisos completos pendientes |
| 2.3 API del flujo principal | 0/3; descripción corregida a «Parcial inicial» | Solo auth y vehículos en backend; flujo integral pendiente |
| 3.1 VIN NHTSA | 1/3; formulario y endpoint de vehículos marcados | Integración vPIC y pruebas de fallos pendientes |
| 4.1 Pruebas y accesibilidad | 1/3; incremento disponible marcado; descripción actualizada con build y 19 pruebas aprobadas | Falta matriz completa de accesibilidad e integración |
| 4.2 Documentación académica | 0/3; descripción corregida a «Parcial» | Falta cotejo punto a punto con las guías FWD |

La tarjeta 1.3 se inspeccionó y quedó en 0/3: las reglas finales de 0.2 siguen abiertas. Las demás tarjetas permanecen sin marcar. No se crearon tarjetas duplicadas.

## Evidencia del repositorio al 1 de diciembre

- `npm run build`: pasó.
- `npm test`: 19 pruebas aprobadas, ninguna fallida.
- `docs/FASE_0_AUDITORIA_2026-11-30.md`: inventario y línea de base; enlazado en la tarjeta 0.3.
- `docs/DECISIONES_FUNCIONALES.md`: CRC y USD, IVA de 13 % confirmados; asuntos abiertos listados.
- `docs/DER_DICCIONARIO.md` y `database/migrations/001_initial.sql`: esquema MySQL y diccionario existentes; sin flujo completo del taller conectado al frontend.
- `backend/auth.mjs`, `backend/vehicles.mjs`, `tests/auth-api.test.ts`: identidad y titularidad iniciales del backend; login de la interfaz todavía local.

## Orden de continuación

1. Terminar 0.1 con el video correcto del jefe de curso, los mockups originales y la matriz RF/RNF con fuente y estado por requisito.
2. Cerrar las reglas de 0.2: transiciones, responsables, agenda, presupuesto, tipo de cambio y retención. Actualizar `docs/DECISIONES_FUNCIONALES.md` con ejemplos y aprobación.
3. Completar 2.1–2.3: transacciones SQL, permisos por rol, conexión del frontend y recorrido verificable entre propietarios, mecánico y administrador.
4. Verificar interfaz y accesibilidad en 1.1–1.4 y 4.1. Agregar evidencia de móvil, escritorio, teclado y estados de error; aprobar el logo final sin letra M.
5. Implementar y probar 3.1–3.5 según dependencias; después cotejar 4.2, desplegar 4.3 y crear/verificar el ZIP 4.4.
6. Pasar una subfase a **En revisión** solo con criterio completo y evidencia; moverla a **Hecho** tras verificación. No marcar un criterio por la sola presencia de una interfaz.

## Datos y decisiones necesarios de Bernny

- Enviar el video correcto del jefe de curso y los mockups originales, o confirmar que se rehagan.
- Confirmar reglas de reprogramación y cancelación, rechazo y versiones del presupuesto, disponibilidad y duración de servicios.
- Definir vigencia del presupuesto, conversión entre CRC y USD si se desea, retención de datos y canal de avisos.
- Revisar y aprobar la marca final sin la letra M como símbolo.
