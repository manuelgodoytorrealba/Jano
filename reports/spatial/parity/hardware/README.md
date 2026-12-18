# Orbit en GPU física · 18 de diciembre de 2026

**Decisión.** Seguir validando Orbit en el Explorer de ficha, con SVG por defecto y Trackball disponible. La navegación a 60 Hz en este escritorio es viable a las escalas habituales. Esta prueba no cubre móviles físicos, GPU integradas ni sesiones de varias horas. El selector sigue limitado al desarrollo. Para volver al motor anterior, elegir SVG en la misma barra.

## Entorno

AMD Ryzen 7 7700, NVIDIA GeForce RTX 5070 de 12.227 MiB, controlador 595.112.07, Linux, Chromium 145.0.7632.6 sin ventana, ANGLE sobre Vulkan 1.4.329. Vista de escritorio de 1.360 × 840 CSS, DPR 1. Servidor Angular de desarrollo. Se consulta WEBGL_debug_renderer_info en el propio canvas de producto y se registra su valor. El navegador se inicia sin rasterizador de software en esta modalidad. El script falla si detecta SwiftShader u otro renderizador de software conocido.

## Retención de recursos

| Prueba | Antes | Después |
|---|---:|---:|
| Variación de nodos DOM tras 200 aperturas y cierres de tarjeta | +2.000 | 0 |
| Variación de nodos DOM entre cambios de motor 1 y 128 | +127 | 0 |
| Variación de listeners entre cambios 1 y 128 | 0 | 0 |
| Heap JS tras GC solicitado en los cambios 1 y 128 | 16,22 → 18,00 MiB | 16,42 → 17,90 MiB |

La primera prueba invoca onEdgeHover con coordenadas de las conexiones reales de Las Meninas y alterna con dismissTooltip. Comprueba visibilidad en cada iteración. El contenedor y su imagen se reutilizan en desarrollo. Al ocultarse la tarjeta se desconectan observadores, eventos de posición y RAF pendientes. [Antes](cards-before.jsonl) y [después](cards-after.jsonl).

En la segunda prueba se alterna SVG → Orbit → SVG en una sola pestaña. Una captura del heap de Chromium reveló una cadena desde la geometría compartida de Sprite hasta el buffer de índices, contexto WebGL y canvas retirado. Ahora cada escena clona una sola geometría, compartida entre todos sus sprites y liberada al salir. El ensayo comprueba identidad del SVG, desaparición del canvas, pérdida del contexto y contadores de texturas y geometrías a cero. [Antes](cycles-before.jsonl) y [después](cycles-after.jsonl).

En las 128 muestras finales se mantienen 2.982 nodos DOM y 446 listeners. Entre las muestras 97 y 128 el heap sube de 17,80 a 17,90 MiB. Incluye Angular, módulos y el propio instrumental de prueba. No se ha aislado ese crecimiento ni medido el uso de VRAM por vista. La verificación cubre montajes repetidos de corta duración.

## Interacción táctil

Chromium emulado a 390 × 844 con reducción de movimiento. Al soltar el dedo el navegador emite pointerleave, que cerraba la tarjeta 200 ms después. Ahora la arista permanece consultable hasta la siguiente interacción. La comprobación espera 800 ms, compara el cuerpo con la justificación íntegra, verifica límites y ausencia de imagen vacía, toca fuera y prueba la pinza. [Captura](movil-relacion.png) y [registro de navegación](navegacion.txt).

## Reproducción

Con la API existente, el servidor local de desarrollo en 4321 y Playwright disponible en Node, configurar CHROME con el ejecutable completo de Chromium. GRAPH_GPU=1 activa la prueba de hardware. Sin la variable se admite el modo de software de la serie previa.

```sh
export GRAPH_GPU=1
node frontend/scripts/graph-parity.cjs > /tmp/serie-gpu.jsonl
GRAPH_CYCLES=128 node frontend/scripts/graph-orbit-check.cjs > /tmp/ciclos-gpu.jsonl
node frontend/scripts/graph-orbit-check.cjs --cards > /tmp/tarjetas-gpu.jsonl
GRAPH_OUTPUT=/tmp/capturas-gpu node frontend/scripts/graph-parity-smoke.cjs
```

Cambios en frontend/src/app/graph-lab/product-scene.ts, graph-scene.component.{html,scss,ts} y graph-tooltip-position.directive.ts bajo features/graph, además de los cuatro scripts indicados o importados desde frontend/scripts, incluido graph-browser.cjs. Sin nuevas dependencias. Comprobación de tipos, 458 pruebas en 109 archivos y compilación local optimizada correctas. Sin módulos espaciales ni rutas de laboratorio detectados en el resultado optimizado. Sin despliegue.

## Rendimiento

[Primera serie](initial.jsonl) y [repetición después de las correcciones](final.jsonl). Mismo protocolo que en la [matriz de paridad](../README.md). En Las Meninas se muestran 15 nodos y 14 conexiones reales. Desde 50 se repiten medios y DTO en estrellas sintéticas con un nodo central de alto grado y posiciones estables. El nivel de detalle agrupa puntos lejanos. Los tiempos se refieren a intervalos RAF, con 16 pasos por gesto hasta 1.000 y 8 en estrés. La p95 en muestras tan pequeñas equivale al intervalo más largo. El giro no existe en SVG. No se forzó SVG por encima de 1.000. Estos datos no miden el coste de descargar imágenes únicas, estabilizar la física ni consultar el Knowledge Core.

| N | Motor | Zoom FPS | p95 ms | Giro FPS | Sin imágenes FPS | Todas las etiquetas FPS |
|---:|---|---:|---:|---:|---:|---:|
| 15 | SVG | 60 | 17 | — | 60 | 60 |
| 15 | Spatial Orbit | 59.8 | 17.6 | 60.1 | 59.8 | 59.8 |
| 15 | Spatial Trackball | 59.9 | 17.4 | 60.1 | 60 | 60.1 |
| 50 | SVG | 59.8 | 17.8 | — | 59.8 | 59.6 |
| 50 | Spatial Orbit | 59.7 | 17.7 | 60 | 59.7 | 59.7 |
| 50 | Spatial Trackball | 59.9 | 17.6 | 60.1 | 59.9 | 60.1 |
| 200 | SVG | 50.2 | 32.6 | — | 59.7 | 47.2 |
| 200 | Spatial Orbit | 59.6 | 18 | 60.1 | 59.7 | 59.3 |
| 200 | Spatial Trackball | 59.8 | 18.3 | 60.1 | 60 | 60.2 |
| 500 | SVG | 34.6 | 55.3 | — | 39 | 29.2 |
| 500 | Spatial Orbit | 59.3 | 20 | 60.1 | 59.5 | 58.8 |
| 500 | Spatial Trackball | 59.5 | 19.5 | 60.1 | 60.1 | 60.9 |
| 1000 | SVG | 23.4 | 100.2 | — | 22 | 17.3 |
| 1000 | Spatial Orbit | 59.4 | 20.7 | 60.2 | 59.4 | 52.6 |
| 1000 | Spatial Trackball | 59.6 | 21.7 | 60.4 | 60 | 54.6 |
| 5000 | Spatial Orbit | 42.2 | 39 | 40.1 | — | — |
| 5000 | Spatial Trackball | 38 | 73.5 | 37.6 | — | — |
| 10000 | Spatial Orbit | 21.7 | 62.8 | 19.9 | — | — |
| 10000 | Spatial Trackball | 19.8 | 128.3 | 21.1 | — | — |

En las fichas pequeñas los tres motores se aproximan al refresco de 60 Hz. A 1.000 nodos sintéticos Orbit alcanza 59,4 FPS en zoom con etiquetas automáticas y 52,6 al forzar todas. En las 14 pruebas espaciales se observaron cero renders durante ocho RAF en reposo y cero texturas al desmontar. En las dos escalas de estrés aún se pierde fluidez. No se recomienda promover automáticamente Orbit para todos los usuarios a partir de este equipo.

En desarrollo se puede abrir [Las Meninas](http://localhost:4321/entity/las-meninas), elegir Spatial Orbit, cambiar etiquetas, activar imágenes y comparar con SVG en la misma ficha. En la vista móvil, abrir Relaciones y el mapa, tocar una conexión y después tocar el fondo.
