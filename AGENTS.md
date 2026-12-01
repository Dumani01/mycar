# Instrucciones de MyCar

Para trabajos de interfaz, usar Impeccable (crítica y auditoría según el alcance) cuando esté instalado en el entorno local. La copia local se encuentra en `.agents/skills/impeccable/SKILL.md` y no forma parte del repositorio. Esta preferencia fue solicitada por el usuario el 27 de noviembre de 2026.

La paleta negro/dorado y la tipografía del sistema son decisiones explícitas del usuario. El botón inferior debe decir **MyCar AI**, usar el collar suministrado adaptado a dorado y abrir la asistencia del rol actual. Preservar accesibilidad, reducción de movimiento, alternativa sin WebGL y navegación móvil por teclado.

La decisión más reciente conserva el chat automotriz desplegable, historial de sesión, HandoffBeam y envío circular con avión animado. La navegación vigente es Navbar2: barra redondeada con mega menú expandible y menú móvil integrado. Sustituye Navbar1 y la fila IconBar. No reintroducir una columna lateral que reduzca el contenido. AnimatedCard se aplica a todas las tarjetas, con radio de 20px y ampliación suave. Conservar el reflejo dorado de los bordes, pero no reintroducir resplandor ni reflejo en su interior. Los efectos no interceptan controles.

El panel de vehículos usa `VehicleCarousel` y el carrusel aportado, con Embla. Cada diapositiva agrupa foto acreditada, marca, modelo, año, placa, kilometraje y VIN del mismo registro. Las flechas están superpuestas en los laterales de la foto; no mostrar el contador inferior ni el texto Garaje MyCar. Flechas, selector y teclado actualizan `selectedCar`; al agregar registros, medir las diapositivas antes de seleccionar la nueva. Mostrar únicamente los vehículos del propietario, sin añadir carros ficticios para llenar el carrusel ni inventar especificaciones no registradas.

El footer vigente es Prism Silk: solo la seda animada, sin `.psf-frame`, marca, enlaces ni textos. Va fuera del `main`, de borde a borde, con transición transparente hacia el fondo y altura de 300px. Paleta del footer: blanco, dorado, negro, amarillo y rojo; el resto conserva negro/dorado. El usuario pidió retirar textos visibles de demo, demostración y ejemplos. Mantener avisos específicos sobre conexiones ausentes y no convertir la limpieza visual en afirmaciones de servicios reales. OBD-II muestra un estado sin hardware, sin cifras simuladas.

La interfaz sigue usando datos locales. El backend tiene migración MySQL y primeros endpoints de identidad y vehículos, pero no está conectado al frontend. Consultar el estado verificado en `docs/PROMPT_MAESTRO_Y_PLAN_MYCAR.md` antes de afirmar que hay IA generativa, n8n, hardware OBD-II o despliegue productivo.




