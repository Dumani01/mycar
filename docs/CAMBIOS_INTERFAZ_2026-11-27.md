# Interfaz MyCar — 27 de noviembre de 2026

- Navbar1 superior con menús de taller, asistencia y cuenta; menú móvil con cierre por Escape y control de foco.
- IconBar con etiquetas que se expanden al pasar el cursor, enfocar o seleccionar un acceso. Usa la paleta existente.
- GlowingEffect en tarjetas, paneles, mensajes y avisos. Un único seguimiento del puntero actualiza el borde; respeta movimiento reducido.
- Prism Silk fuera del contenedor principal, sin bloque de textos, ocupando todo el ancho y con transición hacia el fondo. Incluye alternativa sin WebGL2.
- Eliminadas etiquetas de demostración y textos de ejemplo de la interfaz. Se conservan estados honestos de IA sin conexión, autenticación pendiente y hardware OBD-II ausente. La placa inicial se presenta como MYCAR-01 sin borrar registros del usuario.

Los componentes aportados se adaptaron a React/TypeScript y CSS nativo para conservar el stack. No fue necesario incorporar Tailwind, motion ni otra capa de estilos. Las versiones de referencia anteriores permanecen en componentes/ui; no se montan en la interfaz vigente.

Verificación: 17 pruebas aprobadas de servicios y chat; revisión visual a 390px y escritorio, navegación móvil, Escape, cambio de rol y footer de ancho completo. Sin desbordamiento horizontal en las vistas comprobadas. Revisión visual manual; no se atribuye un resultado a un detector automático de Impeccable.

La limpieza de textos no añade autenticación, almacenamiento remoto, generación IA sin credenciales, n8n ni lectura de hardware.

## Carrusel del garaje

Integrado `interfaces-carousel` con `embla-carousel-react`. Cada diapositiva contiene su fotografía y ficha del mismo vehículo. Selector, flechas y teclado conservan la selección en MyCar. Si hay un solo vehículo, los controles se desactivan y se ofrece agregar otro. No se completan especificaciones desconocidas ni se agregan vehículos al garaje del usuario.

Verificado en un origen local separado del garaje principal con Toyota Corolla 2022 (42.850 km) y Nissan Versa 2021 (17.500 km), seleccionando para el segundo una fotografía acreditada de Wikimedia Commons. Se comprobó avance, retroceso, teclado, foto y datos sincronizados, sin desbordamiento horizontal. La compilación de producción pasó.

## Últimos ajustes

Navbar2 sustituye la navegación anterior, con tarjeta superior redondeada, mega menú y menú móvil. Flechas del carrusel superpuestas a la foto; retirados el contador inferior y Garaje MyCar. Todas las tarjetas usan AnimatedCard. Por petición del usuario se conserva únicamente el reflejo de los bordes: interior sin resplandor. Se verificaron navegación, Escape y cambio de vehículo, además de las capas CSS del borde y el interior.

\n