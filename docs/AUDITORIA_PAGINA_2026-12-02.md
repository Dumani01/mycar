# Auditoría integral de la página MyCar

Fecha: 2 de diciembre de 2026. Alcance: `develop` en el checkout local, portada en 1440×900 y 390×844, código de propietario, mecánico, administrador, chat, autenticación, backend inicial, compilación y pruebas. La revisión no modifica datos del navegador ni acredita un despliegue público. Se ejecutó Impeccable `context`, `shot` y `detect`; el detector devolvió `[]` (sin hallazgos automáticos). Las capturas están en `.impeccable/shots/`.

## Puntuación técnica

| Dimensión | /4 | Evidencia principal |
| --- | ---: | --- |
| Accesibilidad | 2 | Foco visible y reducción de movimiento; chat flotante sin confinamiento de foco y controles móviles pequeños |
| Rendimiento | 2 | Build correcto, JS principal 415.85 kB antes de gzip, animaciones WebGL/canvas y componentes en una página extensa |
| Temas | 3 | Tokens negro/dorado y tema claro; `color-scheme:dark` fijo en controles globales y valores directos en estilos |
| Responsive | 2 | Capturas móviles legibles; botón fijo MyCar AI tapa contenido y algunos controles son pequeños |
| Integridad de implementación | 1 | Vistas locales no conectadas al flujo SQL; agentes de texto fijo y datos iniciales que parecen reales |
| **Total** | **10/20** | Aceptable como prototipo; no listo para uso del taller |

## Hallazgos priorizados

1. **P0 — Autenticación y operaciones de taller no integradas.** `frontend/src/components/ui/login-3.tsx:10–11` acepta cualquier correo y contraseña válidos para cambiar la vista; `frontend/src/main.tsx:55,89,107` mantiene roles y operaciones en estado local. El backend sí tiene bcrypt/JWT y vehículos con titularidad, pero el frontend no lo utiliza. Impacto: no existe acceso ni permisos reales para el flujo visible. Conectar sesión y API antes de datos reales. Comando sugerido: `$impeccable harden`.
2. **P1 — Agentes presentados como herramientas, pero devuelven guías constantes.** `frontend/src/main.tsx:167` muestra AG-01–AG-08; su formulario no lee el texto escrito y asigna una respuesta fija por agente. Impacto: el usuario puede creer que se analizó su consulta. Mostrar explícitamente ejemplos sin formulario o implementar servicios con entradas, permisos y respuesta trazable. Comando: `$impeccable clarify`.
3. **P1 — Datos de inicio con apariencia de citas y presupuestos reales.** `frontend/src/domain.ts:25–35` crea una cita «confirmada» el 3/12/2026, presupuesto y orden, y `main.tsx:135–140` los muestra sin una señal permanente de datos locales. Impacto: confusión sobre trabajo confirmado por el taller. Diferenciar estos registros del flujo real. Comando: `$impeccable clarify`.
4. **P1 — Chat flotante sin modalidad completa.** `frontend/src/CarChat.tsx:43,75–87` enfoca el campo al abrir y devuelve foco al botón al cerrar, pero no confina el foco ni bloquea interacción con el fondo aunque usa `role=dialog`; tampoco declara `aria-modal`. Impacto: navegación por teclado ambigua. Implementar diálogo modal o popover no modal coherente. Comando: `$impeccable harden`.
5. **P1 — Botón MyCar AI tapa contenido en móvil.** Captura a 390×844: ocupa parte inferior de la tarjeta del vehículo; `frontend/src/theme.css:253,265` lo fija sobre el contenido. Impacto: texto y controles cubiertos mientras se desplaza. Reservar espacio o ajustar comportamiento/posición en pantallas estrechas. Comando: `$impeccable adapt`.
6. **P1 — Presupuestos locales sin moneda e IVA confirmados.** `frontend/src/domain.ts:15–24` usa precios ilustrativos en «u.» y `main.tsx:241` muestra total ilustrativo; el usuario ya confirmó CRC/USD e IVA del 13 %. Impacto: el flujo visible no representa la regla acordada. Modelar moneda y partidas con impuesto en servidor antes de presupuestar realmente. Comando: `$impeccable harden`.
7. **P2 — Tema claro incompleto en controles nativos.** `frontend/src/styles.css:2` fija `color-scheme:dark` para inputs/selects/textarea aunque la raíz cambia de tema en `main.tsx:53`. Impacto: menús nativos y controles pueden conservar apariencia oscura. Usar el esquema según tema y revisar ambos modos. Comando: `$impeccable colorize`.
8. **P2 — Controles y textos reducidos en móvil.** `frontend/src/styles.css:8–9` define botones y etiquetas de 10–12 px; las flechas del carrusel y enlaces de texto tienen áreas visuales estrechas. Impacto: lectura y toque difíciles. Verificar tamaño efectivo y separación, ampliando objetivos críticos. Comando: `$impeccable adapt`.
9. **P2 — Conexión de chat se comprueba una sola vez.** `frontend/src/CarChat.tsx:46–50` usa `statusChecked` y no vuelve a consultar el estado al reabrir; si el backend se conecta después, la UI conserva el modo local hasta recargar. Comando: `$impeccable harden`.
10. **P2 — Archivo de interfaz concentrado.** `frontend/src/main.tsx` contiene navegación, tres paneles, formularios, modales y mutaciones. Impacto: cuesta revisar regresiones por rol y probar componentes de forma aislada. Separar por dominio junto a la integración del backend. Comando: `$impeccable polish`.

## Aspectos que funcionan

- `npm run build` pasó; `npm test` aprobó 19/19 pruebas (dominio local, chat y API inicial de identidad/vehículos).
- En portada, las capturas de 1440×900 y 390×844 muestran jerarquía clara, marca negro/dorado consistente y vehículo con foto acreditada.
- El carrusel agrupa foto y especificaciones del mismo registro; la vista de propietario conserva sencillez.
- Hay foco visible global, soporte de movimiento reducido, etiquetas para controles principales y estado OBD-II explícitamente sin hardware.
- El backend inicial rechaza credenciales inválidas y acceso a vehículos de otro propietario en sus pruebas; esta protección aún no cubre el flujo que ejecuta la página.

## Orden recomendado

1. `harden`: conectar autenticación, permisos y flujo SQL de 2.2–2.3; eliminar la posibilidad de confundir cambios locales de rol con acceso real.
2. `clarify`: diferenciar registros de ejemplo y convertir las fichas de AG-01–AG-08 en ejemplos honestos hasta que existan servicios.
3. `adapt`: quitar la obstrucción móvil del botón AI y revisar tamaños táctiles.
4. `colorize` y `harden`: comprobar tema claro, modalidad del chat y reconexión.
5. `polish`: modularizar la interfaz y repetir la auditoría visual y funcional por rol.

La auditoría no demuestra contraste WCAG medido ni recorrido manual exhaustivo de todas las pantallas; esas verificaciones quedan en 4.1 de Trello.
