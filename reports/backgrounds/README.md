# JANO · Laboratorio de fondos generativos

18 de diciembre de 2026 · Desarrollo local sobre main 7d74dd8d. Imagen es la opción inicial. Conserva la clave Classic para leer preferencias antiguas. Los primeros vídeos y mediciones usan el nombre anterior. Los modelos son opcionales en producto. El laboratorio solo se incluye en desarrollo.

**19 de diciembre · Monarca para administradores.** En Tema y fondo, selecciona Monarca y usa la paleta Tema para ver el ámbar original. La paleta personalizada y Rainbow conservan las venas y las manchas claras. La animación respeta movimiento reducido. La geometría solo se entrega desde `GET /api/app-settings/background/monarch` con sesión ADMIN, sin caché compartida. Si falta autorización, el catálogo omite la opción y el cliente descarta la selección al restaurar la sesión.

El navegador muestrea las regiones vectoriales una vez para generar pares simétricos. El shader articula las alas alrededor del tórax con un desfase hacia las puntas. Se conserva una llamada de dibujo y el mismo presupuesto de partículas. El vídeo documenta el renderizado local con Chromium y sesión simulada. La API se probó por separado con el guard de roles real y la identidad de prueba.

[Ver aleteo](monarca.mp4) · [Tema oscuro](monarca-oscuro.png) · [Tema claro](monarca-claro.png)

**19 de diciembre · Color de las partículas.** En Tema y fondo, selecciona una composición. Tema conserva la tinta de JANO, Personalizado permite elegir un color y Rainbow recorre el espectro con el reloj de animación. Solo cambia el color de los puntos. La opción Imagen oculta estos controles. Aplicar guarda la paleta con las preferencias locales. Cancelar descarta la prueba.

[Rainbow en oscuro](particles-rainbow.png) · [Personalizado en claro](particles-custom.png)

Al recargar se muestra una base de contornos mientras se recuperan las preferencias. Se excluye la imagen verde anterior por su nombre de archivo sin borrar la subida ni cambiar la base de datos. En Chromium con móvil y tableta emulados no hubo solicitudes de ese archivo al cambiar entre imágenes y partículas.

[Grabación de los seis modelos](motion.mp4) · [Oscuro](dark.png) · [Claro](light.png) · [Apariencia](settings.png) · [Ajustes en claro](settings-light.png) · [Ajustes en móvil](settings-mobile.png) · [Home](home-light.png) · [Explorer](explorer.png) · [Móvil](mobile.png) · [Las Meninas](orbit.png)

[Imagen personal](personal.png) · [Archivo](archive.png) · [Investigaciones](research.png) · [Mi espacio](space.png)

En Ajustes → Tema y fondo → Imagen, elegir un JPEG, PNG, WebP o AVIF. Aplicar guarda el archivo en IndexedDB bajo la clave local de la cuenta o del invitado. Cancelar descarta la selección. Quitar imagen personal y Aplicar vuelve al fondo global. Los archivos antiguos sin propietario siguen siendo comunes al navegador hasta que cada perfil elija o quite la imagen. No se envían archivos personales al servidor. La opción global del administrador se mantiene independiente.

## Fichas públicas · 19 de diciembre

[Las Meninas](entity-flow.png) · [Entidad en móvil](entity-mobile-photo.png) · [Andy Goldsworthy](research-photo.png) · [Investigación en móvil](research-mobile-flow.png)

Se probaron /entity/las-meninas y /research/ag26-research-andy-goldsworthy con Flow en oscuro e Imagen en claro, en Chromium de escritorio y móvil táctil emulado. Las pruebas de investigación se limitaron a la vista pública previa a la compra. La política en core/background.ts admite parámetros de lectura y fragmentos. app.scss mantiene la imagen personal en pantallas táctiles y frontend/src/styles.scss protege el texto cuando el fondo está activo.

## Prueba personal

1. Con las dependencias del lockfile, Node 22.23.4 y la API de desarrollo en localhost:3000, ejecutar desde la raíz `PORT=4321 npm start -w frontend`. No usar datos de producción.
2. Abrir [Background Lab](http://localhost:4321/lab/background). Elegir Flow y cambiar a Sphere. Usar Cambiar tema para probar la paleta de la aplicación. La elección de tema conserva el comportamiento inmediato de JANO. Aplicar y Cancelar afectan al fondo. Para comparar, dejar los controles al 75 % de densidad e intensidad, elegir Low, Medium y High y cambiar el ancho. Las medidas bajo la escena son píxeles internos, puntos, FPS de dibujo, intervalo medio y llamadas por fotograma del fondo. Una escena estática conserva sus puntos y deja de emitir frames.
3. Activar Las Meninas y desplazar la página hasta ver el grafo y parte de la composición. Girar y hacer zoom. El grafo usa el componente de producto y la API local. Perder contexto afecta al fondo. Cambiar a Imagen y volver a un modelo para recuperarlo. Liberar desmonta el editor y descarta el borrador. Montar recupera lo guardado.
4. Aplicar y visitar [Home](http://localhost:4321/home) y [Explorer](http://localhost:4321/entities/artwork). Con sesión, abrir [Ajustes](http://localhost:4321/settings) y Tema y fondo. Como invitado, el laboratorio permite editar y guardar sin abrir Ajustes. Restaurar fondo y Aplicar devuelve Imagen y los valores de fábrica, conserva las imágenes personales y el tema.
5. Para repetir la serie, con Playwright resoluble por Node, ejecutar `node frontend/scripts/background-bench.cjs`. BASE cambia el origen local, CHROME el ejecutable y NODE_PATH permite Playwright externo. El script comprueba la presencia de dibujo en ambas escenas, reposo, reducción de movimiento, salida de pantalla, pérdida y desmontaje. La extensión WEBGL_lose_context debe estar disponible para esa prueba.

## Auditoría y alcance

El [informe espacial](../spatial/README.md) distingue la evaluación histórica del estado desplegado. La revisión local de main coincide con origin/main. Spatial Orbit ya es el motor interactivo y el respaldo es SVG. La deuda de validación en Lenovo física sigue abierta.

- Angular 21, SSR en todas las rutas, hidratación con repetición de eventos, Zone.js y recuperación inicial de sesión. El servidor entrega Classic. La preferencia se recupera después del primer render de cliente. La capa se difiere y el motor se importa únicamente al montar un modelo. RAF, medidas y eventos del motor se ejecutan fuera de Angular. Solo el laboratorio solicita métricas.
- AppAppearanceService resuelve sistema, claro y oscuro en data-theme. El tema usa jano.theme. La foto personal vive en IndexedDB jano-appearance y prevalece sobre la imagen pública de AppSettingsApi. Las imágenes se mantienen intactas. La nueva clave local versionada jano.background.guest o jano.background.user.<id> separa invitado y cuentas. Se rechazan versiones y modelos desconocidos, se acotan rangos y se filtran tipos. No hay contrato de apariencia por cuenta en Prisma. La configuración pública es global. No se envían preferencias personales a ese endpoint ni se añaden migraciones. Sin sincronización entre dispositivos. El tema continúa siendo común al navegador.
- El shell aislado aplica imagen y velo en -2 y -1. La capa fija aparece antes del contenido en nivel 0, sin recibir puntero ni foco. El fondo generado cubre la foto mientras está activo. Classic omite por completo la capa. No se tocan las cartas, cabecera, navegación ni espaciados. Las tintas vienen de --color-text y --color-reference-accent sobre --color-bg. Grafito y azul en papel cálido para claro, marfil y azul gris para oscuro. Sin inversión, bloom ni selector RGB libre para preservar esas combinaciones.
- El shell incluye Inicio, Archivo y categorías, Investigaciones públicas, búsqueda, Mi Espacio, Suscripción y pagos, Perfil, Ajustes, Mesa editorial y Acerca de JANO. Archivo elimina su fondo opaco solo cuando hay una personalización. El grafo del panel administrativo conserva una base opaca y prioridad durante gestos. Las fichas públicas de entidades y de investigaciones conservan el fondo alrededor de las superficies de lectura y del grafo. Las colecciones con grafo, autenticación, investigación privada y edición se excluyen del motor. Explorer3D mantiene el renderer de cartas. Ajustes puede montar un segundo contexto para la vista previa durante la personalización. Las miniaturas no crean contextos.
- Se comprobó Flow en los destinos del menú con sesión simulada y se verificó la carga, cancelación, persistencia tras navegar y eliminación de una imagen en ambos temas. Las respuestas privadas de pagos y del grafo administrativo sin sesión real no permitieron validar su contenido.
- GraphComponent, graph-lab/product-scene.ts, Three ForceGraph y OrbitControls conservan su propio renderer, papel 2D, picking, controles, pausa, descarte de recursos y respaldo. La capa ambiental desconoce los DTO y las cámaras. Compartir renderer exigiría coordinar tamaños, borrado, profundidad, eventos y recuperación en vistas distintas. La serie de rueda no justifica ese acoplamiento. No se hizo una comparación A/B con un renderer compartido. El mapa administrativo tiene otro ciclo y tampoco comparte recursos.

## Investigación de Casberry

Se abrió [Particles](https://particles.casberry.in/) en Chromium, se cerró el tutorial, se movió el ratón, se avanzó de Sphere a Cube y se abrió la galería. En la primera carga se mostraron **6 modelos de sistema y 30 comunitarios** con opción de cargar más. [Listado comunitario observado](community.txt). No constituye un inventario permanente. El tutorial menciona Galaxy, Quantum Strings, Torus y DNA Helix. El carrusel de sistema observado ofrece Sphere, Cube, Helix, Donut, Nebula y Fireflies. Esfera, volumen cúbico, hélice, toro y nubes con distinta dispersión son familias distintas. Flow, Attractor, Terrain y Vortex son propuestas de JANO. Donut motiva probar Torus como superficie cerrada con sección modulada.

La interfaz permite navegación orbital, zoom y pinza, auto-rotación, velocidad, cantidad, tamaño y modos de aproximación geométrica, muelle, enjambre y turbulencia. El cursor admite atracción, repulsión y giro. Las formaciones cambian de destino con movimiento intermedio. Hay opciones de medios, texto, código personalizado, exportación, control gestual y efectos. En emulación táctil de 390 × 844 se cargó Sphere con canvas de 390 × 844 y sin exceso de ancho. Una muestra de 30 RAF al cambiar a Cube tardó 5.309 ms en software. No equivale a rendimiento sostenido, ni a las condiciones de la serie JANO.

El HTML y el [módulo público](https://particles.casberry.in/main.js?v=ea4e77d4) muestran Three 0.160, OrbitControls, InstancedMesh, atributos de tamaño y opacidad, ShaderMaterial, texturas de posición, GPUComputationRenderer y rutas de actualización de matrices. El módulo declara 20.000 como cantidad inicial. Importa también EffectComposer, bloom, desenfoque, afterimage, LUT, cargadores y WebXR. El documento carga MediaPipe. No se verificó la activación de cada pase ni se accedió a la cámara. El [anuncio del autor](https://www.reddit.com/r/threejs/comments/1xhyhpk/releasing_ai_particles_simulator_v20/) describe exportación y 100.000 partículas. No se extrapola esa cifra.

No se identificó en el sitio ni en el [perfil enlazado](https://github.com/CasberryIndia) una licencia aplicable al simulador o a los trabajos de terceros. La disponibilidad del JS y la exportación de creaciones no acreditan permiso para redistribuir el motor. Se siguió el [criterio de licencia explícita](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository). No se reutilizó código, material gráfico, escenas, shaders ni código comunitario. Las miniaturas proceden de nuestros renders. El motor no importa código de Casberry ni ejecuta fórmulas proporcionadas por usuarios.

## Motor y decisiones

Un programa WebGL2 propio emite POINTS con una llamada por frame. Dos secuencias de baja discrepancia basadas en gl_VertexID dan coordenadas estables al variar densidad. Flow cruza ondas con desfase. Sphere distribuye por altura y azimut con relieve y giro. Attractor proyecta una órbita de Lorenz, precalculada en un Float32Array de 480.000 bytes por montaje, con descarte inicial y muestras permutadas. Terrain agrupa puntos en 64 curvas de nivel. Vortex dispone seis brazos con giro y respiración radial. Torus modula sección e inclinación. Se eligió Lorenz por sus dos lóbulos, fáciles de reconocer a baja opacidad. Aizawa, Thomas y Halvorsen quedan sin prototipar. No se añadieron variantes que exigiesen más evaluación sin una función visual nueva.

Three r183, Points y BufferGeometry eran viables. Las formas analíticas solo necesitan un programa y un buffer. No se necesita cámara de escena, mallas instanciadas, ruido volumétrico ni simulación persistente con texturas ping-pong. El cálculo por vértice evita subir posiciones cada frame. No se atribuye una mejora cuantificada frente a Three. Para añadir un modelo, ampliar models, definir su rama en shape y añadir la miniatura. Los parámetros, el encuadre, el ciclo y la liberación son comunes. Transición cúbica de 850 ms entre posiciones con un único programa. El cursor desplaza según profundidad con amortiguación. Sin captura de gestos. La animación continúa al desplazarse. Solo el arrastre y el zoom sobre el grafo suspenden temporalmente el dibujo. Las tarjetas usan WebP, sin contextos.

Low, Medium y High limitan puntos a 8.000, 20.000 y 40.000, DPR a 1, 1,25 y 1,5 y cadencia a 15, 24 y 30 FPS. El área reduce la cantidad y se limita el buffer a unos tres millones de píxeles. Auto empieza en Medium con el perfil de escritorio. Si durante tres ventanas consecutivas de un segundo el intervalo RAF medio de página supera 19 ms o el intervalo del fondo supera su objetivo en 35 %, baja a Low hasta desmontar. El descenso único evita oscilaciones. No se detectan modelos de dispositivo.

**Auto táctil · 19 de diciembre.** Con puntero principal grueso, Auto limita el fondo a 1,1 millones de píxeles, DPR 1, 14.000 puntos y 30 FPS. Si se cumple el mismo criterio de sobrecarga, pasa a DPR 0,8, 6.000 puntos y 20 FPS. Ambas cadencias encajan en pantallas de 60 y 120 Hz. Low, Medium y High elegidos manualmente conservan sus presupuestos. Los cambios de tamaño visibles mantienen el reloj de animación.

Comparación local contra 406505792499 con Chromium y SwiftShader, pantalla táctil emulada de 1180 × 820, DPR 2, Flow al 75 % de densidad. Dos ventanas de 3,5 s en cada página con compilación optimizada y dos de 2,2 s en el laboratorio de desarrollo. FPS del fondo calculados a partir de llamadas de dibujo por tiempo RAF. No se midieron fotogramas presentados por una GPU física.

| Vista | FPS antes | FPS después |
| --- | --- | --- |
| Archivo con desplazamiento programático | 24,3 / 23,9 | 30,2 / 29,9 |
| Las Meninas | 24,2 / 24,2 | 30,2 / 29,9 |
| Laboratorio con el grafo de Las Meninas visible | 24,4 / 23,9 | 29,9 / 30,3 |

La página mantuvo unos 60 callbacks RAF por segundo, con p95 de 17 ms. A pantalla completa el fondo pasó de 1475 × 1025 y 15.000 puntos a 1180 × 820 y 10.500 puntos. Durante 30 cambios sucesivos de altura se observaron 28 valores de tiempo distintos en 28 dibujos. Al rotar se conservó el canvas y con movimiento reducido cesaron los dibujos tras estabilizarse.

IntersectionObserver, visibilitychange y ResizeObserver controlan la actividad. Movimiento reducido o pausa dibujan solo al cambiar parámetros, tema o dimensiones. Sin WebGL2, fallo de enlace o pérdida queda visible el fondo anterior. El desmontaje cancela RAF, observadores y escuchas, borra programa y buffer y solicita perder el contexto. Una pérdida requiere volver a montar el modelo. No se modifica la preferencia guardada.

## Mediciones

Chromium Headless Shell 145, Linux, ANGLE Vulkan **SwiftShader por software**, DPR 1, 1360 × 840 CSS, preview de 809 × 426, desarrollo con API local y Playwright externo. [Datos completos](bench.jsonl). Una ventana de unos 2,3 s por escenario. Flow al 75 %, sin cambiar el tamaño del panel entre calidades. Classic mide el editor sin canvas. El caso fuera de pantalla usa 1360 × 400 y el grafo visible en reposo. El estático ya había dibujado un frame. El grafo de Las Meninas mostró 11 entidades y 10 relaciones iniciales. Se enviaron 36 eventos de rueda alternando ±48 cada seis RAF. Se esperó a que la cámara se estabilizara antes de empezar.

FPS de página y p95 miden el intervalo entre callbacks RAF. FPS de fondo es el número de llamadas ambientales dividido por el tiempo total, incluidas las pausas de interacción. Las llamadas WebGL2 son totales observados en la ventana, separadas por canvas. No incluyen el papel 2D ni garantizan presentación por el compositor. Heap es JS de toda la pestaña con GC solicitado antes de cada serie. Tareas indica tiempo de tareas del hilo principal según CDP, no CPU total ni tiempo de GPU.

| Escenario | FPS página | p95 ms | FPS fondo | Heap MiB | Llamadas fondo / grafo | Tareas ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Classic | 60.8 | 16.8 | 0.0 | 8.62 | 0 / 0 | 19 |
| Low | 60.1 | 16.8 | 15.1 | 9.54 | 35 / 0 | 71 |
| Medium | 60.3 | 16.8 | 24.3 | 9.60 | 56 / 0 | 119 |
| High | 60.3 | 16.8 | 30.4 | 9.63 | 70 / 0 | 176 |
| Classic + Orbit | 60.5 | 16.9 | 0.0 | 13.43 | 0 / 396 | 127 |
| Orbit + Low | 60.1 | 16.9 | 10.4 | 13.72 | 24 / 396 | 164 |
| Orbit + Medium | 60.4 | 16.9 | 16.5 | 13.93 | 38 / 396 | 197 |
| Orbit + High | 60.1 | 16.9 | 20.3 | 14.04 | 47 / 396 | 246 |
| static | 60.8 | 16.8 | 0.0 | 13.96 | 0 / 0 | 18 |
| reduced | 60.7 | 16.8 | 0.0 | 13.98 | 0 / 0 | 14 |
| offscreen | 60.6 | 16.8 | 0.0 | 14.69 | 0 / 0 | 21 |
| lost | 60.8 | 16.8 | 0.0 | 14.72 | 0 / 0 | 21 |

El grafo recibió el mismo trabajo en las cuatro pasadas. Durante la primera prueba el host de Orbit detenía la propagación de la rueda y el fondo seguía activo. La escucha pasiva en captura permite ceder la ventana del gesto sin modificar Orbit. Con High el tiempo de tareas prácticamente se duplica respecto a Orbit solo aunque el p95 siga en 16,9 ms. Se mantiene la exclusión en páginas con grafo.

**Home real.** La [prueba exploratoria](routes.jsonl) de 3 s tras esperar 1,4 s dio 52,6 FPS con Classic y 48,8 con Flow. El fondo cumplía su propia cadencia mientras la página perdía fluidez. Se añadió el criterio de RAF global. En [dos repeticiones alternas](home.jsonl) de 3 s tras esperar 4,8 s, Classic dio 48,7 y 53,4 FPS y Flow 51,3 y 50,9. Auto pasó a unas 15 llamadas por segundo en ambos casos. El segundo contador de draws corresponde a otros canvas WebGL2 de Home. No se puede afirmar paridad en hardware físico. Las cargas alternaron entre 91 y 176 ms hasta load, con caché compartida y contenido variable. Se observaron mensajes de hidratación sin componentes omitidos y ninguna excepción. No se aisló el coste de hidratación.

**Interacción y estabilidad.** Los cambios de modelo y tema conservaron el mismo canvas. Desde el clic programático hasta dos RAF pasaron 30,9–33,7 ms. Esa medida no incluye completar el morph. La [prueba de ciclos](soak.jsonl) anterior al ajuste de Auto alternó Flow y Classic 12 veces. Se contó cero canvas ambientales al terminar cada bloque de cuatro. Durante un minuto de Sphere se dibujaron 1.441 frames adicionales. El heap tras GC pasó de 10,19 a 10,37 MB y volvió a 10,36 MB al desmontar. El contador loss del documento no acredita la liberación de contextos ya desconectados. No se dispone de VRAM ni de perfiles de retención prolongados.

**Corrección de scroll.** La pausa de 160 ms se reiniciaba con cada evento de rueda en cualquier vista. Se restringió al zoom del grafo. En Chromium se registraron 34 dibujos durante 32 eventos de rueda en Ajustes con 155 px de desplazamiento, y 38 y 35 dibujos en Inicio y Explorer respectivamente durante 24 eventos por vista. La prueba automatizada comprueba que un flujo continuo de eventos fuera del grafo sigue produciendo frames. La tabla anterior corresponde a la medición inicial.

**Validación funcional.** Se comprobó selección, teclado con flecha en densidad, cancelar, aplicar, recargar, modo claro y oscuro, exclusión en ficha, movimiento reducido emulado, pérdida forzada, shader inválido inyectado en navegador de prueba y arranque con WebGL2 bloqueado. Se ejercitó Ajustes navegando desde el menú con respuesta local simulada de sesión y se verificó la clave de cuenta tras recargar. No se utilizaron credenciales ni se modificaron usuarios. En 390 × 844 el documento midió 390 px de ancho. Se inspeccionó el árbol de accesibilidad de Chromium. Las etiquetas son nativas, el modelo expone aria-pressed, los mensajes de guardado usan status y el canvas es decorativo. No se midió contraste de cada superposición ni se probó lector de pantalla físico, dispositivos táctiles reales, energía, pestaña en segundo plano o sesiones de horas. La grabación es evidencia visual del navegador, no una fuente de FPS.

## Archivos, verificación y reversión

- Integración en frontend/src/app/{app.ts,app.html,lab.routes.ts,graph-lab/lab.routes.dev.ts}, core/{app-appearance.service.ts,background.ts,background.spec.ts} y features/settings/settings.component.{ts,html}.
- Motor y laboratorio en frontend/src/app/background/{layer.component.ts,engine.ts,particles.ts,editor.component.ts,editor.component.html,editor.component.scss,lab.component.ts}. Miniaturas en frontend/public/backgrounds. Prueba en frontend/scripts/background-bench.cjs y evidencias en reports/backgrounds. Sin dependencias nuevas, cambios de grafo, migraciones o despliegue.
- Comprobaciones locales con npm run typecheck -w frontend, npm test -w frontend -- --watch=false y ng build --configuration production a directorio temporal. Se superaron 469 pruebas en 111 archivos y ESLint sobre los archivos de aplicación modificados. La compilación optimizada mantiene el aviso CommonJS de ngraph.forcelayout de Three ForceGraph. La ruta y el título de laboratorio no figuran en los bundles optimizados. La distribución incluye la capa diferida y las miniaturas.
- Reversión individual mediante Classic. Para apagar el experimento en desarrollo, poner backgroundsEnabled a false y retirar la entrada lab/background en graph-lab/lab.routes.dev.ts. En producción, poner backgroundsEnabled a false en frontend/src/app/lab.routes.ts y volver a desplegar. Mantener labRoutes vacío. Para retirarlo por completo, revertir los puntos de integración anteriores y retirar los nuevos módulos y miniaturas. Las claves sin uso son inocuas. No borrar imágenes ni restablecer la base de datos.

**Dictamen.** Pendiente de validación física. Revisar las composiciones en MacBook y Lenovo de 8 GB, comparar navegación y scroll con Classic en GPU física, comprobar Safari y Android, lector de pantalla y contraste sobre cartas translúcidas, y perfilar una sesión larga con cambios de cuenta, rutas y pérdida de contexto. La equivalencia estética con la referencia queda pendiente de criterio editorial.
