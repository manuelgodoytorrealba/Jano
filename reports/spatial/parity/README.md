# Paridad del grafo de JANO

[Validación con GPU física, 128 cambios y 200 tarjetas](hardware/README.md)

[Última validación de Orbit](#validación-adicional-de-orbit)

## Inventario antes de la intervención

Referencia local de producto en frontend/src/app/features/graph, contrastada con las dos escenas de desarrollo y la [auditoría previa](../README.md). No se accedió a producción. Cada fila identifica el propietario que debe mantenerse al cambiar el renderer.

| Capacidad y estados | Referencia SVG | B y C iniciales |
|---|---|---|
| Carga por slug o DTO externo, vacío, carga, error, idioma, traducciones de expansiones | GraphComponent y EntitiesApi | Parcial, carga independiente |
| Ficha, artículo, colección, recomendados, publicación, Research privado con apertura restringida | Entradas, salidas y guardas del componente | Solo laboratorio |
| Vista dividida, imagen, grafo, móvil, foco de espacio, pantalla completa nativa, error y Escape | Plantilla, workspace y lifecycle | Panel aparte |
| Imagen principal, medios, licencia, pie, zoom, doble toque, movimiento y ajuste | graph-image e image-viewport | Miniatura en panel |
| Tipo y kind, símbolos, formas, halo, borde, centro, jerarquía, atenuación, llegada y candidato | graph-render, entity-symbols y graph-scene | Esferas |
| Miniaturas autorizadas, recorte cover, carga diferida, fallo y preferencia compartida | graphNodeImage, graph-persistence | Sin imagen en nodo |
| Etiquetas auto, siempre, ocultas, compactas, año, truncamiento, prioridad, oclusión y pausa durante gestos | graph-derived, graph-labels, graph-label-layout | Nombres limitados |
| Tipología, grosor, trazo, dirección, curvas paralelas, candidato, etiqueta de arista, área de impacto | graph.config y graph-layout | Líneas simples |
| Hover de nodo con intención, título, tipo y resumen, salida diferida y retención con foco | GraphScene y GraphComponent | Ausente |
| Hover de arista, texto íntegro opcional, doble toque, scroll, Escape y límites de tarjeta | graph-stage-interactions y graph-tooltip-position | Solo panel |
| Selección, clic en vacío, doble activación, apertura inmediata opcional, selección externa y rutas | handleNodeActivation, nodeSelect y nodeOpen | Parcial |
| Arrastre de nodo, centro fijado, pan, pinza, zoom, ajuste, centrado y reinicio | graph-interaction-runtime y graph-camera-runtime | Sin arrastre de nodo |
| Inspector, filtros por tipo, todos/ninguno, capas de profundidad, selección oculta | graph-filters y graph-derived | Un filtro |
| Recuentos visibles, restantes, añadir, contraer por lotes, expansión remota, deduplicación, error | graph-exploration y graph-progressive-disclosure | Otro historial |
| Preferencias por slug, posición de imagen y grafo, restauración, redimensionado, preservación de runtime | graph-persistence y graph-lifecycle | Estado del laboratorio |
| Menús, foco de teclado, lectores de pantalla, tema, móvil, movimiento reducido | Controles, inspector y estilos | Parcial |
| Estabilización, suspensión, destrucción, ausencia o pérdida de WebGL | SVG sin dependencia de GPU | Fallback A |

El contrato GraphEdgeDto no expone evidencias ni procedencia estructuradas. La ausencia de justificación deja la tarjeta sin cuerpo. El ratón en SVG consulta por hover y la activación de arista es específica del doble toque móvil. No existe una selección de arista persistente de dominio.

## Resultado de la migración experimental

**Decisión provisional.** SVG sigue siendo el valor inicial. Los dos controles espaciales se prueban en el mismo GraphComponent del Explorer de ficha. Se conserva el laboratorio anterior para contrastar la navegación. El mapa global de administración y el explorador de tarjetas 3D tienen otros contratos y quedan fuera.

| Área | Orbit y Trackball integrados | Evidencia y límites |
|---|---|---|
| Carga, idioma, filtros, selección, capítulos de expansión, recuentos, contexto e imagen principal | Compartido con SVG | Mismas señales, entradas, servicios y acciones. [Capas](capas.png), [selección](seleccion.png). Probados el detalle y la revelación por lotes. Sin recorrido completo de todas las superficies privadas. |
| Miniaturas, tipos, recorte, ausencia de foto, color de borde, formas y símbolo | Implementado | [SVG](svg.png), [Orbit](orbit.png), [sin imágenes](simbolos.png). Solo se solicita la URL resuelta para el grafo. Si el servidor no permite CORS, queda el símbolo. |
| Centro, selección, vecinos, hover, candidato, atenuación | Implementado con diferencias | Halo y trazo con el color de tipo. La entrada de miniaturas incorpora el fundido de 320 ms. Queda fuera el fondo ambiental SVG. |
| Etiquetas y tema | Implementado | [Claro](claro.png) y [oscuro](orbit.png). Siempre respeta todas las etiquetas habilitadas por el componente y puede producir solapes. Auto evita colisiones en pantalla. Ocultas mantiene las tarjetas. |
| Hover de entidad y relación | Implementado | [Entidad](nodo.png), [relación](relacion.png). Misma tarjeta HTML y cuerpo editorial, miniatura y extremos cuando corresponden. |
| Continuas, discontinuas, flechas, múltiples, bidireccionales | Implementado | [Primera relación](paralela-0.png) y [segunda](paralela-1.png) de la ficha de cárdigan con Capas. Se comprueba cada ID y el texto literal asociado. Flecha omitida si no cabe entre nodos. |
| Interacción de aristas | Implementado | Área de 9 px a cada lado, 13 px táctil. Primero nodo más próximo a cámara, después líneas a 3 px y desempate por ID. Clics consecutivos recorren coincidencias. Se reutiliza la activación del producto. |
| Órbita, giro libre, pan, zoom, enfoque interrumpible, arrastre y reset | Implementado | [Registro](navegacion.txt). El arrastre de ratón conserva Z y modifica el plano XY, con precisión limitada de canto. El centro permanece fijo. En táctil se prioriza navegación. |
| Historial, cámara y pantalla completa | Parcialmente verificado | Las Meninas → Diego Velázquez → Atrás conserva selección, posición proyectada y 130 %. Pantalla completa verificada. La cámara se guarda por motor y centro en la pestaña. Persiste el alcance original de filtros y posiciones, sin historial adicional de lotes remotos. |
| Móvil, teclado, movimiento reducido, accesibilidad | Parcialmente verificado | [Vista móvil](movil.png), Chromium emulado 390 × 844 con reducción de movimiento, pinza de 100 a 178 %. Teclas [ y ] para recorrer, Enter para activar nodo y Escape para cerrar. Falta lector de pantalla y hardware móvil real. |
| Pérdida de contexto, pausa, salida | Implementado | Pérdida forzada mediante WEBGL_lose_context con retorno a SVG. Se desconectan listeners y observadores y se liberan mapas, materiales, geometría y contexto. |

## Decisiones de implementación

El laboratorio inicial asignaba un punto y un enlace simple a cada elemento. Así quedaban fuera las reglas de presentación de graph-render, la identidad de las aristas paralelas y las acciones del Explorer. Ahora GraphScene recibe la misma representación derivada para ambos motores. El cambio de modo conserva la instancia de GraphComponent. Angular sustituye graph-engine.ts solo en desarrollo y carga product-scene.ts bajo demanda. B original usa 3d-force-graph en el laboratorio. Las dos opciones integradas usan Three ForceGraph con controles de Three.js intercambiables.

La disposición XY permanece en JANO. La [distribución en volumen](volume/README.md) asigna profundidad por posición en el conjunto sin filtrar y distancia al centro, sin significado editorial. Se desactiva el segundo cálculo de fuerzas. Los sprites de Three.js miran a cámara y comparten texturas de 128 px por aspecto y origen. Se conserva la forma al dibujar la miniatura recortada. Los planos exigirían gestionar su orientación. Un atlas dinámico añadiría reasignaciones y sincronización. Con 64 fotos prioritarias y reutilización por clave no se ha demostrado una necesidad de atlas. A partir de 81 nodos, los de radio inferior a 6 px pasan a un conjunto de puntos con color por tipo salvo elementos destacados. Se reservan hasta 32 posiciones relevantes según grado y profundidad. La selección y el hover reciben prioridad.

El segundo canvas es 2D. Proyecta los trazos y las etiquetas sin pedir otro contexto WebGL. El picking aplica isPointInStroke sobre las mismas curvas tras descartar áreas ajenas al cursor. Se evita comprobar hover durante el arrastre y se agrupan los movimientos rápidos. El dibujo se solicita al cambiar datos, tema, tamaño, texturas, interacción o cámara. IntersectionObserver y visibilitychange suspenden la vista. No hay un bucle adicional para fondos.

## Cómo probar y revertir

1. Con la API local existente y las dependencias del repositorio, ejecutar `PORT=4321 npm start -w frontend` desde la raíz. Usar Node 22.23.4. Abrir [Las Meninas](http://localhost:4321/entity/las-meninas) en el Explorer de la ficha. En móvil entrar en Relaciones y abrir el mapa.
2. En la barra del grafo elegir SVG, Spatial Orbit o Spatial Trackball. En móvil aparecen Orbit y Trackball. Alternar imágenes y etiquetas, pasar por Barroco y la conexión con Diego Velázquez, cambiar capas, añadir y ocultar conexiones. Arrastrar el fondo para girar, usar botón secundario para desplazar y rueda o pinza para cambiar escala.
3. Elegir un vecino, abrir su ficha y volver. Probar las dos curvas de [cárdigan](http://localhost:4321/entity/moda-masculina-cardigan) y alternar el tema. El laboratorio de referencia sigue en [/lab/graph/las-meninas](http://localhost:4321/lab/graph/las-meninas).
4. Volver a SVG desde el selector para restablecer la preferencia en esa pestaña. Para retirar el experimento en desarrollo, eliminar el reemplazo de graph-engine.ts en angular.json y reiniciar. La compilación de producción ya usa el cargador nulo. Sin migraciones, escrituras de dominio ni despliegue.

## Medición reproducible

Ejecutar desde la raíz `node frontend/scripts/graph-parity-smoke.cjs` y `node frontend/scripts/graph-parity.cjs > /tmp/serie.jsonl` con Playwright resoluble por Node (NODE_PATH si está instalado fuera del proyecto) y CHROME apuntando a Chromium. El script usa ng.getComponent de desarrollo. [Serie con las funciones activas](bench.jsonl) y [control previo al agrupamiento de puntos](unbatched.jsonl).

Equipo AMD Ryzen 7 7700, Linux, Chromium Headless Shell 145.0.7632.6, SwiftShader, 1360 × 840 CSS, DPR 1, desarrollo Angular. Las Meninas aporta 15 nodos y 14 conexiones reales. Desde 50 se repiten DTO y medios con IDs de prueba, posiciones en espiral y estrella de N−1 aristas. Se fuerza el total visible en el modelo, independientemente de los límites progresivos de producto. La cantidad de miniaturas únicas es limitada. Estas series miden interacción tras la carga con posiciones estables, sin red ni calentamiento físico, y no representan el tamaño del Knowledge Core.

Se inyectan 16 pasos de rueda por escenario y rotación espacial por puntero, 8 en estrés. FPS se calcula sobre intervalos RAF y p95 en ms. Se ensayan imágenes con etiquetas automáticas, sin imágenes, sin etiquetas y con todas las etiquetas hasta 1.000. Selección, filtro y revelación de cuatro nodos miden hasta dos RAF mediante las señales compartidas. El coste del picking aislado promedia 100 consultas a puntos medios de trazos, 20 en estrés. El tiempo de tarjeta incluye Playwright y espera de visibilidad. El heap JS con GC solicitado excluye memoria GPU. Las llamadas WebGL excluyen el canvas de texto y curvas. Se comprueban ocho RAF en reposo y retirada del canvas. Una serie corta no acredita estabilidad térmica ni ausencia de fugas a largo plazo.

| N | Motor | Zoom FPS | p50 / p95 ms | Sin fotos FPS | Sin texto FPS | Todo visible FPS | Giro FPS | Picking µs | Texturas / llamadas | Heap inicial / tras salida MiB |
|---:|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 15 | SVG | 31.4 | 35.9 / 39.8 | 28.1 | 30.7 | 29.8 | — | — | — | 19 / 19 |
| 15 | Orbit | 29 | 37.5 / 40.4 | 28.2 | 29.2 | 29.1 | 26 | 10 | 15 / 15 | 24 / 25 |
| 15 | Trackball | 28.3 | 38.1 / 47.4 | 26.2 | 27.1 | 26.7 | 26.7 | 8 | 15 / 15 | 25 / 25 |
| 50 | SVG | 29.3 | 37.9 / 44.1 | 30.1 | 31.1 | 29.6 | — | — | — | 26 / 25 |
| 50 | Orbit | 27.5 | 39.8 / 46.4 | 27.6 | 29.1 | 28.4 | 27 | 17 | 16 / 50 | 26 / 25 |
| 50 | Trackball | 28.3 | 37.6 / 42.5 | 26.6 | 26.4 | 26.7 | 26.8 | 18 | 16 / 50 | 26 / 26 |
| 200 | SVG | 36 | 31.1 / 45.6 | 27.3 | 29.4 | 26.4 | — | — | — | 28 / 29 |
| 200 | Orbit | 28.7 | 36.8 / 45.1 | 27.2 | 28.8 | 28.8 | 28.3 | 61 | 16 / 33 | 29 / 29 |
| 200 | Trackball | 28.7 | 36.6 / 43.1 | 26.6 | 26.3 | 26.2 | 26.8 | 62 | 16 / 33 | 30 / 29 |
| 500 | SVG | 30.7 | 38.3 / 76.1 | 25.4 | 24.2 | 26.5 | — | — | — | 34 / 37 |
| 500 | Orbit | 29 | 36.6 / 43.9 | 27.7 | 29 | 28.2 | 28.4 | 123 | 12 / 33 | 36 / 35 |
| 500 | Trackball | 28.5 | 37.1 / 48.1 | 26.1 | 26.3 | 26.2 | 26.8 | 149 | 12 / 33 | 37 / 35 |
| 1000 | SVG | 22.2 | 48.7 / 79 | 15.7 | 16.6 | 15.5 | — | — | — | 46 / 50 |
| 1000 | Orbit | 27.2 | 38.3 / 57.5 | 24.8 | 28 | 27.3 | 28.1 | 163 | 13 / 33 | 49 / 46 |
| 1000 | Trackball | 27 | 37.6 / 51.4 | 26.4 | 26.3 | 26.1 | 27 | 181 | 13 / 33 | 50 / 46 |
| 5000 | Orbit | 17.7 | 58.3 / 63.7 | — | — | — | 18.8 | 220 | 13 / 33 | 72 / 53 |
| 5000 | Trackball | 16.9 | 55.8 / 122.3 | — | — | — | 17.1 | 215 | 13 / 33 | 72 / 53 |
| 10000 | Orbit | 10.1 | 102.8 / 121.8 | — | — | — | 10.2 | 265 | 14 / 33 | 99 / 62 |
| 10000 | Trackball | 9.6 | 99.1 / 192.5 | — | — | — | 9 | 280 | 14 / 33 | 100 / 62 |

| 15 reales, ms | Tarjeta entidad | Tarjeta relación | Selección | Filtro | Añadir cuatro |
|---|---:|---:|---:|---:|---:|
| SVG | 178 | 29,9 | 70,3 | 38 | 70,9 |
| Orbit | 91,9 | 88,7 | 72,3 | 45,5 | 43,8 |
| Trackball | 99,4 | 109,1 | 74 | 76 | 75,8 |

**Lectura.** SVG es más rápido en zoom en la ficha real. Orbit responde antes en hover de entidad, que en SVG tiene una espera intencional de 140 ms. La tarjeta de arista tarda más en WebGL. Conviene perfilar la actualización de la tarjeta y la escena completa antes de optimizar el picking, que aislado cuesta 10 µs en Orbit. [Repetición anterior de hover](hover.jsonl) y [serie antes de ajustar etiquetas y extremos fuera de pantalla](preajuste.jsonl).

A 500 el p95 de Orbit baja de los 76,1 ms de SVG a 43,9 ms. A 1.000 mejora también la media de zoom. A 10.000 Orbit pasa de 8.944 llamadas y 4,6 FPS en la primera versión espacial a 33 y 10,1 FPS con el agrupamiento y los ajustes posteriores. Es una prueba de estrés con degradación visual. No es fluido. No se forzó SVG por encima de 1.000 en esta serie. En los 14 casos espaciales hubo cero renders durante la ventana en reposo, cero texturas y cero canvas espaciales al desmontar y contexto liberado. El heap tras cambiar a SVG llega a 62 MiB al final de la serie frente a 19 MiB al inicio. Se conservan el componente, módulos y cachés. No se ha aislado cuánto se retiene tras sucesivas sesiones. El valor final de SVG mide la vista todavía montada.

## Archivos y validación

- En frontend/angular.json se configura el reemplazo local. En frontend/src/app/features/graph cambian graph.component, graph-scene.component y graph-controls-bar.component (TS, HTML y estilos donde corresponda), graph.models.ts, graph-tooltip-position.directive.ts y graph-canvas-selection.spec.ts. Se añade graph-engine.ts.
- En frontend/src/app/graph-lab se añaden graph-engine.dev.ts, product-scene.ts, billboards.ts, distant-nodes.ts, projection.ts y projection.spec.ts. Los scripts nuevos son frontend/scripts/graph-parity.cjs y graph-parity-smoke.cjs. Evidencias en reports/spatial/parity.
- La fase previa ya incluye frontend/package.json, package-lock.json, app.routes.ts, lab.routes.ts, graph-stage-interactions.ts, graph-runtime.spec.ts, los archivos de laboratorio y graph-bench.cjs. Sin cambios adicionales de dependencias en la integración.
- Regresiones corregidas durante la validación. Las curvas inversas recuperan carriles diferentes, el zoom conserva la parte visible de una conexión cuando sale un extremo, el modo Siempre omite el descarte por colisiones y el selector móvil abreviado mantiene la fila en 390 px. El retorno a la ficha recupera selección y cámara. Se mantiene la protección ante pérdida de WebGL.
- Pendiente antes de una decisión de producto. Perfilar tarjetas sobre GPU física, probar zoom y desplazamiento en trackpad real, navegación por lector, dispositivos táctiles y cambios de contexto privado, repetir con múltiples densidades reales y comprobar memoria en sesiones largas. Las evidencias actuales justifican conservar Orbit como candidato experimental.

Verificación final del 18 de diciembre de 2026. Pasaron `npm run typecheck -w frontend`, `npm test -w frontend -- --watch=false` (458 pruebas en 109 archivos), los dos scripts de navegador y `git diff --check`. Compilación local desde frontend con `ng build --configuration production --output-path=/tmp/parity-prod`. La búsqueda en la salida de navegador y servidor no encontró lab/graph, three-forcegraph, 3d-force-graph, product-scene ni la clave de la cámara espacial. No se publicó la compilación.

## Validación adicional de Orbit

Se mantiene SVG por defecto y Orbit como candidato experimental. Esta serie posterior acota la latencia y la memoria en Las Meninas. No reemplaza los datos de escala de arriba.

| Medida | Antes | Después |
|---|---:|---:|
| Mediana desde pointermove hasta visibility visible en el DOM | 42,4 ms | 2,8 ms |
| Mediana desde el movimiento en Playwright hasta la confirmación de visibilidad | 79,2 ms | 7,2 ms |
| Variación de nodos DOM entre ciclos 1 y 16 | +4.575 | +15 |
| Variación del heap JS entre ciclos 1 y 16 | +2,57 MiB | +0,90 MiB |

[Datos de control](orbit-before.jsonl) · [Primera validación](orbit-after.jsonl) · [Repetición con expansión](orbit-repeat.jsonl)

En la misma configuración de Chromium se midieron 12 entradas de ratón sobre la conexión con Diego Velázquez tras descartar la primera. Se verificó el ID de la relación. La primera métrica utiliza MutationObserver y excluye la presentación física del fotograma. La segunda incluye la automatización. El control reúne una prueba de tarjeta previa a cambiar su posicionamiento y otra de memoria previa a la reutilización del SVG. Comparar variaciones dentro de cada serie, pues el número inicial de elementos depende también del instrumental.

La tarjeta espacial esperaba un RAF aunque ya tenía coordenadas de pantalla. Se posiciona al terminar de actualizar el HTML mediante una microtarea. El SVG mantiene su cálculo de cámara. Una captura de heap mostró objetos SVG desconectados retenidos por el registro de eventos de Angular. Al cambiar de motor se aparta la vista SVG y se reinserta la misma instancia al volver. Sigue ocupando memoria mientras esté aparcada, sin participar en detección de cambios. La prueba comprueba identidad con WeakRef, liberación del contexto y texturas y ausencia de canvas al volver. Persisten una variación de un nodo por ciclo y crecimiento de heap que requieren mediciones más largas.

La expansión de cuatro entidades dio diez dibujos con fundido y dos con movimiento reducido. Ambos casos registraron cero dibujos en los 300 ms de reposo observados después de 750 ms. El fundido utiliza el conjunto de llegadas que ya produce JANO.

Cambios adicionales en graph-svg-active.directive.ts, graph-scene.component.ts y su plantilla, graph-tooltip-position.directive.ts, graph-lab/product-scene.ts y frontend/scripts/graph-orbit-check.cjs. Reproducir con `node frontend/scripts/graph-orbit-check.cjs` en el mismo entorno de Playwright. La opción `--hover` limita la ejecución a la tarjeta. Pasaron la prueba de navegador completa, 458 pruebas unitarias, comprobación de tipos y compilación local optimizada en /tmp/orbit-prod sin las rutas ni módulos del laboratorio.
