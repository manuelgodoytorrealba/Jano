# Atlas de JANO · evaluación del 18 de diciembre de 2026

## Estado al cierre del 18 de diciembre de 2026

La versión desplegada en producción es `bbbfd724ce6b`. Para continuar el trabajo, usar la rama `main`.

- `aa69b8c74dce` activó Spatial Orbit en el grafo interactivo sin selector de motor. SVG sigue disponible automáticamente si falla WebGL. [Probar Las Meninas](https://janoarchive.com/entity/las-meninas).
- `f8ae679ea33e` incorporó el deslizamiento vertical y horizontal en el carrusel de tabletas. Un toque abre la ficha.
- `bbbfd724ce6b` centró la tarjeta en vertical y evitó que el panel de información se abriera al girar la pantalla. Pasaron 465 pruebas del frontend. En producción se verificaron los gestos y la rotación con Chromium en tableta emulada.

Queda por comprobar el rendimiento y la interacción en la Lenovo física de 8 GB. En el [Explorer de obras](https://janoarchive.com/entities/artwork), girar la tableta sin recargar, comprobar el centrado y deslizar en ambos ejes. Abrir una ficha y comprobar el desplazamiento vertical sobre la imagen.

## Evaluación inicial y resultados históricos

Los informes de [paridad](parity/README.md) y [rendimiento](parity/hardware/README.md) documentan etapas anteriores al despliegue. Las decisiones de esas etapas se conservan para interpretar las mediciones.

**Decisión inicial.** Mantener el grafo SVG en producto. Proseguir la validación con Three ForceGraph y OrbitControls en desarrollo. En Las Meninas el SVG ya sigue el refresco del navegador. La ventaja espacial aparece al aumentar el número de elementos simultáneos. Todavía faltan paridad editorial y pruebas en hardware físico para justificar una migración.

[Oscuro](oscuro.png) · [Claro](claro.png) · [Selección de relación](relacion.png) · [Primera serie](baseline.jsonl) · [Segunda serie](bench.jsonl)

## Auditoría previa

- **Contrato.** EntityGraphController y EntityGraphService sirven GET /api/entities/:slug/graph, aplican localización, resuelven medios y miniaturas, normalizan dirección, etiquetas y justificación pública. EntitiesApi.graph devuelve GraphResponseDto. El tipo público incluye estado opcional de candidato, tipo, dirección, peso y justificación. No incluye campos estructurados de procedencia, evidencias ni correspondencias imagen–relación. El panel conserva lo recibido. Introducir citas o inferir influencia por cercanía falsearía la lectura.
- **Dominio y consumidores.** GraphComponent acepta slug o graphData. Lo usan entity-detail-view (incluidos artículos), collection-detail, recommended-discovery-map y research-publication. El mapa recomendado preserva el runtime entre cambios. Los consumidores coordinan ficha, foco de espacio, imagen y navegación. ResearchGraphComponent privado también monta GraphComponent con apertura desactivada, selección externa y preservación de estado. Recibe las mejoras de cámara compartidas y conserva su propio flujo de revisión. Según arquitectura 04, 15 y 16 el grafo deriva del conocimiento privado. Ninguna propuesta o conexión visual lo modifica. El mapa global de administración usa cámara ortográfica Three.js y worker propio. Entities Explorer 3D gestiona tarjetas, texturas, RAF y liberación aparte. No mezclar sus hubs ni recursos con el contrato público.
- **Preparación.** graph-setup adapta sin mutar el DTO. graph-layout normaliza grados y paralelas, distribuye vecinos en anillos, aplica repulsión por pares y fuerzas de enlace. El coste por paso es cuadrático en nodos más enlaces. Mil nodos requieren 499 500 pares por paso. El calentamiento tiene 16–32 pasos según tamaño. graph-animation limita los pasos por movimiento medio y tope de frames. El detalle de escritorio desactiva el bucle físico tras preparación. graph-loop permite deriva opcional, desactivada por defecto. El componente pasa scratch indefinido en el layout filtrado, con asignación de fuerzas por paso. Reutilizar el del grafo completo alteraría el conjunto simulado.
- **Presentación.** graph-derived aplica filtros, selección, vecinos, visibilidad por escala y presupuesto de etiquetas. graph-progressive-disclosure limita una estrella inicialmente a 5 relaciones en móvil, 10 o 12 en escritorio para grafos grandes. graph-exploration fusiona por ID y coloca vecinos. graph-render y graph-scene combinan rutas SVG, halo, símbolos, marcadores de dirección, texto y miniaturas lazy en foreignObject. Cada arista genera tres paths, incluidos aura y zona de interacción. Las etiquetas usan graph-labels y graph-label-layout. La cámara transforma un grupo, pero cambios de escala también afectan señales, tamaños, textos y geometría. El coste observado no permite separar con precisión pintura, DOM y Angular.
- **Interacción y memoria.** graph-stage-interactions, graph-interaction-runtime y graph-camera-runtime gestionan captura de puntero, pan, arrastre, hover, gestos, cola RAF y foco. La escala se limita a 0,24–2,4. graph-lifecycle y graph-persistence serializan foco en coordenadas del mundo, escala, posiciones, selección y filtros por slug, además del encuadre relativo de imagen. El arranque puede volver a priorizar la entidad central. El SVG deja rasterización y caché al navegador. No posee contexto WebGL. El ciclo se detiene al quedar sin trabajo y se cancelan suscripciones y temporizadores al salir. El acoplamiento importante está en GraphComponent, que reúne carga, gestos, selección, cámara, imagen y persistencia en más de 2.200 líneas.
- **Diagnóstico reproducible.** Antes, un delta de un píxel aplicaba el mismo factor que cien. Un par inverso producía 1,1 × 0,92 = 1,012. Tras diez pares la escala crecía un 12,7 %. Limpiar solo el destino tampoco apagaba el indicador de animación. Se reutiliza la interrupción completa y un factor exponencial recíproco limitado, normalizando píxeles, líneas y páginas. El foco respeta reducción de movimiento y la deriva queda deshabilitada con esa preferencia. Se mantienen ancla de cursor, límites y acumulación RAF.

## Investigación y decisión

Se revisaron las distribuciones instaladas, licencias y manifiestos. [3D Force Graph](https://github.com/vasturiano/3d-force-graph) 1.81.0 integra [Three ForceGraph](https://github.com/vasturiano/three-forcegraph) 1.44.1 y three-render-objects 1.46.0. Todos son MIT, como [Three.js](https://github.com/mrdoob/three.js/tree/r183) 0.183.2 ya instalado. npm registra versiones de ambos grafos el 17 de diciembre de 2026. Hay mantenimiento reciente y riesgo de incompatibilidad entre versiones. Se fijan las dos importaciones directas de laboratorio en devDependencies, compartiendo la misma instalación de Three. No se eliminan dependencias. El núcleo incluye d3-force-3d y ngraph.forcelayout. La envoltura añade controles, tooltip, composición y tween mediante three-render-objects.

El [ejemplo grande](https://github.com/vasturiano/3d-force-graph/blob/master/example/large-graph/index.html) carga blocks.json y usa color, tooltip y clic. El [básico](https://github.com/vasturiano/three-forcegraph/blob/master/example/basic/index.html) crea 300 nodos aleatorios, cámara en perspectiva y Trackball, limita DPR a 2 y ejecuta tickFrame, controles y render continuo. Es trabajo diferente del SVG editorial. Por defecto d3 calcula fuerzas y enfría la simulación con decaimiento de alfa, velocidad y límites de tiempo o ticks. Los meshes pueden compartir geometría de esfera y los enlaces simples usan líneas. WebGL reduce el trabajo de DOM pero el número de objetos, llamadas, picking y píxeles sigue importando.

| Criterio | A · SVG actual | B · 3D Force Graph | C · Three ForceGraph |
|---|---|---|---|
| Navegación | Plano, foco y zoom anclado | Rotación libre con roll | Órbita con vertical estable |
| Rendimiento | Eficiente en el caso real pequeño | RAF continuo visible | RAF a demanda e inercia |
| Memoria | DOM, imágenes y layout | Escena, renderer y compositor | Escena y renderer propios |
| Cámara | Transformación afín | Trackball de la envoltura | Orbit de Three |
| Personalización | Símbolos, flechas, paralelas, tipografía | Accesores y objetos personalizados | Control de escena y picking |
| Escala | Revelado progresivo | Agrupación de enlaces disponible | Misma agrupación y control de calidad |
| Arquitectura | Integración nativa | Ciclo interno y cámara propios | Adaptador en frontera visual |
| Mantenimiento | Código propio y pruebas | Menos montaje, más dependencias | Limpieza y eventos a cargo de JANO |
| Móvil | Adaptación dedicada | Gestos Trackball | Gestos Orbit y panel accesible |
| Integración | Ficha, colecciones y Explorer | Solo laboratorio | Solo laboratorio |

[Trackball](https://threejs.org/docs/pages/TrackballControls.html) conserva inercia y deja cambiar el horizonte. Su zoom por rueda es acumulativo, con zoomSpeed 1,2 y amortiguación dinámica 0,2. [Orbit](https://threejs.org/docs/pages/OrbitControls.html) mantiene el eje vertical, facilita recuperar orientación y aquí usa amortiguación 0,14, giro 0,68 y zoom 0,8. B usa picking gestionado por la biblioteca, C lanza un rayo al pulsar y descarta arrastres. La interpolación hacia un vecino conserva el vector de vista y se cancela al iniciar un gesto. Se prefiere C por orientación, suspensión en reposo y control del picking. Falta validar la preferencia con usuarios.

## Límites de la implementación

A monta el componente real con todas las relaciones iniciales. B y C comparten coordenadas iniciales de JANO, profundidad ilustrativa acotada, perspectiva de 50 grados y encuadre común. Se usan cero ticks de fuerza para aislar navegación y evitar que el filtro reordene el mapa. No se compara la convergencia natural de d3 con la de JANO. Se preservan anclas al expandir y se puede deshacer la expansión. Las bibliotecas reciben exclusivamente copias de coordenadas e identificadores, porque mutan los extremos de enlace. No se persisten datos de dominio. El regreso desde la ficha usa el historial del laboratorio y vuelve a pedir las expansiones. Los modos representan un plano y una composición con relieve que admite dos cámaras. Un universo libre con comunidades no tiene aún justificación empírica.

La escena limita a 16 los nombres priorizados por selección y grado, oculta colisiones y reduce texto al alejarse. La ficha lateral contiene nombre completo, tipo, imagen del DTO, resumen y relaciones accionables por teclado. La vista usa colores de la paleta de JANO y líneas atenuadas. Se conserva la imagen contextual en el panel para no subir texturas masivas a GPU. Sprites y atlas exigirían límites de resolución y expulsión de texturas. Quedan fuera del prototipo las fotos en nodos, rutas de varios saltos, separación gráfica de paralelas, flechas dentro del canvas, leyenda por forma y filtro de tipo de entidad. Dirección y candidatos se leen en la lista. El selector directo se limita a 500 entidades y las relaciones se paginan de 50 en 50. El tema local cambia el laboratorio y no las preferencias globales. La interfaz experimental está en español.

Se destruye la escena anterior al cambiar de motor. Se desconectan observadores, eventos, controles, buffers y materiales, se destruye el renderer y se libera el contexto. Una pérdida de contexto vuelve al SVG. Se suspende la vista espacial al ocultarse o salir de pantalla. Un futuro [fondo generativo](https://particles.casberry.in/) debería detenerse detrás de una vista opaca, respetar movimiento reducido y compartir un pase solo si las mediciones lo justifican. No se ha añadido fondo ni gestor global de GPU.

## Mediciones y condiciones

AMD Ryzen 7 7700, 16 hilos disponibles, Linux, Chromium Headless Shell 145.0.7632.6, ANGLE Vulkan SwiftShader por software, 1360 × 840 CSS, DPR 1, panel 1040 × 682, Angular development, API local y español. Playwright externo, navegador sin limitación de CPU añadida. Prueba exploratoria de una serie por configuración con caché compartida. Los números corresponden a esta máquina. No representan GPU dedicada, Safari ni móvil real.

Las Meninas procede de la API local. Al expandir el primer vecino el grafo pasa de 15 a 43 entidades. El resto son estrellas deterministas con un hub de grado N−1. En 200, 1.000 y 5.000 se conectan además hasta tres predecesores por nodo. El recuento refleja elementos entregados simultáneamente al renderer, no el catálogo completo ni el número de píxeles discernibles. En SVG se comprueba el número de nodos DOM. Se interrumpe la escalada de A tras 1.000 por el bloqueo observado. [Estrés de C](estres.png) muestra la saturación del hub incluso cuando se reduce detalle.

Cada serie envía 36 eventos de rueda de ±48 píxeles, en grupos de seis, uno por RAF. Se comprueba el desplazamiento de la cámara espacial. Las tasas miden cadencia RAF durante el gesto, sin garantía de presentación de cada frame por el compositor. Los valores algo superiores a 60 reflejan el muestreo corto. Misma entrada, diferente sensibilidad. A mantiene su propia cámara y simulación. El ensayo compara experiencias completas y no aísla la biblioteca en abstracto.

| N | E | A FPS / p95 ms | B FPS / p95 ms | C FPS / p95 ms |
|---:|---:|---:|---:|---:|
| 15 | 14 | 60.1 / 16.8 | 60.2 / 17 | 60 / 16.9 |
| 50 | 49 | 60.1 / 16.8 | 61 / 17.1 | 61.3 / 17 |
| 200 | 790 | 52.4 / 25.1 | 60.8 / 17.4 | 60.1 / 18 |
| 500 | 499 | 47.8 / 32.4 | 56.6 / 19.5 | 60 / 18.9 |
| 1000 | 3990 | 9.8 / 128 | 57.9 / 18.6 | 60.1 / 19.7 |
| 2000 | 1999 | — | 39.4 / 27.5 | 40.4 / 28.3 |
| 5000 | 19990 | — | 14.8 / 71.8 | 15.9 / 68 |
| 10000 | 9999 | — | 8.8 / 119.8 | 9.6 / 112.4 |

Los JSONL incluyen p50 y máximo en ms. La columna ready mide cuatro RAF desde aplicar el dato y elegir motor con módulos cargados. A ya está montado en la primera lectura. Es una aproximación reproducible a disponibilidad, no el tiempo de interacción desde carga fría. stable añade espera hasta que A desactiva física, con límite de 8 s. En B y C coincide con ready por diseño. selection y filter son tiempos hasta dos RAF tras la acción programática en el panel. No incluyen picking ni el final del vuelo. expand incluye red local. Todas son muestras individuales.

| Las Meninas | ready ms | stable ms | selección ms | filtro ms | expansión ms | heap antes / durante / después MiB |
|---|---:|---:|---:|---:|---:|---:|
| A | 39,4 | 2121,7 | 33,3 | 35,9 | 66,8 | 21 / 23 / 23 |
| B | 120,1 | 120,1 | 53,2 | 51,2 | 80,8 | 23 / 27 / 24 |
| C | 97,2 | 97,2 | 51,7 | 49,7 | 82,4 | 24 / 24 / 24 |

- Al suprimir nombres o la imagen contextual de C tras seleccionar se midieron p95 de 16,9 y 16,9 ms respectivamente. En B fueron 16,8 y 16,8 ms. El coste queda por debajo de lo distinguible en este caso pequeño. El experimento no mide decodificación en frío, galerías ni el coste aislado de las etiquetas SVG.
- [Llamadas WebGL](draws.jsonl) recoge otra pasada instrumentando drawArrays, drawElements y sus variantes instanciadas. Se cuentan diez RAF en reposo tras esperar 500 ms y dos RAF al enviar un evento de rueda. A 1.000 nodos B realizó 10.020 llamadas en reposo y C cero. En los dos RAF de rueda, 2.004 y 1.002. Los valores start y end son coordenadas Z. No hay lectura de VRAM, energía ni tiempo GPU físico.
- before y after son heap JS de toda la pestaña con GC solicitado mediante CDP, used es una muestra sin GC al acabar el movimiento. Se vuelve a A y se comprueba que quedan cero canvas en el panel en los 21 casos. A 10.000, C pasa de 45 a 86 y vuelve a 45 MiB. La serie completa crece de 21 a 45 MiB tras alternar y calentar escenarios, incluido un salto de 32 a 43 con A a 1.000. No prueba ausencia de fugas. Se necesita una sesión larga con tamaño fijo y perfiles de retención.
- La primera serie usa resolución 8, sin agrupación y con la rueda original en A. En la segunda, por encima de 500 se agrupan enlaces, se reduce opacidad, radio y resolución a 4 y se evita recargar datos al elegir nodo. Con 5.000 C pasa de 4,1 a 15,9 FPS. La mejora conjunta no permite asignar un porcentaje a cada cambio.
- Se descartó una serie intermedia que parecía llegar a 60 FPS con nodos instanciados. Three ForceGraph 1.44.1 encadena setPosition al retorno de getMatrixAt, que devuelve void en Three r183. Las capturas mostraban nodos ausentes o superpuestos y la cámara de B no avanzaba. Se retiró esa opción, se comprobó el movimiento de ambas cámaras y se revisaron las capturas. No se parcheó Three ni se actualizó globalmente.

## Verificación, reproducción y reversión

1. Con las dependencias del lockfile instaladas, Node 22.23.4 y la API de desarrollo en localhost:3000, ejecutar desde la raíz `PORT=4321 npm start -w frontend`. No usar datos de producción.
2. Abrir [Las Meninas](http://localhost:4321/lab/graph/las-meninas) o sustituir el slug por otra entidad pública local. A muestra la implementación actual. B permite giro libre. En C arrastrar para orbitar, botón secundario para desplazar, rueda o pinza para acercar, dos dedos para desplazar. Probar Encuadrar y Pantalla completa. La selección y las acciones del panel admiten teclado.
3. Elegir Diego Velázquez, pulsar la relación de autoría, expandir y contraer. Filtrar CREATED_BY, abrir ficha y volver. [Registro de navegación](navegacion.txt) muestra la cámara antes y después. Se comprobó picking real en B y C, interrupción con rueda, encuadre, pantalla completa, regreso desde la ficha, caída a A al perder contexto y arranque sin WebGL. [Vista móvil](movil.png) corresponde a Chromium táctil emulado a 390 × 844 con reducción de movimiento. Al cambiar desde escritorio con el menú global desplegado hay que cerrarlo con la X. No se validaron gestos multitáctiles en un dispositivo físico.
4. Para repetir las mediciones, con Playwright resoluble por Node y Chromium disponible, ejecutar `node frontend/scripts/graph-bench.cjs > /tmp/atlas.jsonl`. CHROME admite la ruta al ejecutable y NODE_PATH permite usar Playwright externo. La pasada original usó Playwright 1.66.0-alpha-2026-12-10. El script usa ng.getComponent solo en desarrollo. Comprobar la GPU declarada en la primera línea antes de comparar.
5. Se ejecutaron 81 pruebas de grafo y la suite completa de frontend (457 pruebas en 108 archivos), typecheck y compilación local optimizada a un directorio temporal. Se buscó la ruta, selector y nombres de las bibliotecas en los artefactos de cliente y servidor sin coincidencias. Sin despliegue, modificaciones de API, migraciones ni escrituras sobre la base de datos.

**Archivos.** frontend/angular.json, frontend/package.json, package-lock.json, frontend/src/app/app.routes.ts y lab.routes.ts, graph-lab/{lab.routes.dev.ts, lab.component.ts, lab.component.html, lab.component.scss, spatial.ts}, features/graph/{graph.component.ts, graph-stage-interactions.ts, graph-runtime.spec.ts}, frontend/scripts/graph-bench.cjs y reports/spatial/ con este informe y evidencias.

**Rollback.** Elegir A para salir de WebGL. Para retirar el laboratorio, eliminar la sustitución en development, la inclusión de labRoutes, los dos archivos de rutas de laboratorio, graph-lab y el script, y revertir las dos adiciones de desarrollo con su lockfile. La corrección del SVG es independiente y reversible en los tres archivos de features/graph. No hay estado persistente que migrar. Antes de promover C, repetir en MacBook y móvil físico con grafos reales densos, medir sesiones largas, verificar gestos, navegación asistida y legibilidad de paralelas, y comprobar recorridos editoriales con usuarios.
