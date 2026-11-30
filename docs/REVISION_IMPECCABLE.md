# MyCar crítica y auditoría de interfaz

Method: dual-agent (A: /root/critique_design · B: /root/audit_technical).

Revisión independiente realizada el 27 de noviembre de 2026 sobre la interfaz y el acceso inferior MyCar AI. Los resultados son una línea base previa a las últimas ampliaciones del chat, las fotos y los efectos. Las correcciones posteriores se verificaron directamente; no se inventó una puntuación nueva ni se certificó cumplimiento WCAG.

## Crítica de diseño

| Heurística | Puntos sobre 4 | Observación |
| --- | --- | --- |
| Estado del sistema | 3 | Ubicación y límites de la demostración visibles |
| Lenguaje familiar | 4 | Conceptos automotrices claros |
| Control y libertad | 2 | El acceso al centro IA podía reiniciar el agente |
| Consistencia | 3 | Entradas de asistencia con recorridos diferentes |
| Prevención de errores | 3 | Entradas limitadas y ejemplos identificados |
| Reconocimiento | 3 | Navegación rotulada y acceso persistente |
| Eficiencia | 2 | Pasos adicionales para seleccionar herramientas |
| Estética y minimalismo | 3 | Jerarquía clara y acento controlado |
| Recuperación de errores | 2 | Validación básica y servicios aún en demostración |
| Ayuda | 3 | Descripciones y límites disponibles |
| **Total** | **28/40** | **Buena base; puntuación provisional del alcance revisado** |

La composición es específica de un taller: vehículo, kilometraje declarado, cita, presupuesto e historial. La paleta negro/dorado y las fuentes del sistema son requisitos del usuario, no defectos. El usuario móvil gana un acceso inferior fácil de encontrar; un usuario de teclado dispone de controles semánticos y foco visible.

Prioridades de la revisión A:

1. **P2, pérdida de contexto IA:** se añadió una guarda para no reiniciar la sección actual. El nuevo chat conserva mensajes y borrador al cerrarse y reabrirse durante la sesión y dispone de reinicio explícito.
2. **P2, acciones rápidas pequeñas en móvil:** las etiquetas se elevaron a 14 px en los estilos compartidos.

## Auditoría técnica

| Dimensión | Puntos sobre 4 | Observación |
| --- | --- | --- |
| Accesibilidad | 2 | Dos problemas de nombre y navegación por teclado |
| Rendimiento | 3 | Animaciones acotadas, pausa y limpieza implementadas |
| Theming | 4 | Tokens centralizados y modo oscuro explícito |
| Responsive | 3 | Breakpoints y tablas desplazables; validación inicial limitada |
| Integridad | 4 | Contenido del producto y demostraciones identificados |
| **Total** | **16/20** | **Bueno; línea base provisional** |

Hallazgos de la revisión B y correcciones:

- **P1, diálogos sin nombre accesible:** el título ahora usa `useId` y se vincula mediante `aria-labelledby`. El navegador reconoció el diálogo «Fotografías · Toyota Corolla».
- **P1, navegación móvil cerrada accesible al teclado:** se aplica `visibility:hidden` a la barra cerrada en móvil. Al abrirse se enfoca el primer control; Escape cierra y devuelve el foco al botón del menú. Ese recorrido se comprobó en el navegador.

## Verificaciones posteriores

- Compilación de React/TypeScript y 17 pruebas de dominio y chat.
- Consulta automotriz, rechazo de una receta y conservación del historial al cerrar/reabrir el chat.
- HandoffBeam presente y estado de escritura confirmado mediante su atributo `data-phase`.
- Shader WebGL activo y foto local cargada con anchura natural de 960 px.
- Búsqueda pública de Nissan Versa con resultados y créditos reales de Wikimedia.
- Vista móvil de 390 × 844; separación vertical entre chat y botón inferior. Se corrigió el cálculo de anchura para descontar el contenedor y la barra de desplazamiento.
- Footer compacto, con 24 px de espacio inferior reservado. La propuesta de mármol se retiró a petición del usuario; la entrega conserva la estructura Ruixen original en negro/dorado.

## Límites y notas de ejecución

El cargador de contexto falló al crear una caché global bloqueada. Se leyeron las referencias del skill, los requisitos y el código. El detector se intentó una vez con caché en `work/`; falló al descargar el motor por resolución DNS de GitHub. No produjo JSON ni permite declarar un escaneo automático limpio o evaluar falsos positivos. Se utilizó revisión de código y navegador como evidencia alternativa.

Las evaluaciones A y B fueron aisladas, sin compartir resultados antes de su finalización. A usó una pestaña propia temporal y B revisó fuente. No hubo inyección de overlays: el navegador disponible solo permite evaluación de DOM de lectura. No se generó slug ni tendencia mediante el ejecutable indisponible; este archivo es un archivo manual de la revisión, no una salida del detector. No había una lista de exclusiones de crítica que aplicar. No se crearon archivos temporales de informes ni un servidor de overlays. La vista de desarrollo se conserva porque el usuario solicitó verla en vivo.

Siguientes comandos de referencia: `$impeccable harden` para estados y accesibilidad, `$impeccable adapt` para validación en dispositivos reales y `$impeccable polish` para el acabado. La revisión no bloquea la continuación de las tareas ya autorizadas.

Questions skipped: delegated read-only assessments with two priority design issues; the scoped corrections were already authorized.
