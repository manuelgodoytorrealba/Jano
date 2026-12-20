# Entorno espacial del grafo de JANO

## Cómo probarlo

Abre una ficha en desarrollo, por ejemplo [Múnich](http://localhost:4300/entity/munich), [Las Meninas](http://localhost:4300/entity/las-meninas), [Arte conceptual](http://localhost:4300/entity/arte-conceptual) o [Representación](http://localhost:4300/entity/representacion). En la barra del grafo, pulsa **Entorno espacial**, junto a Imágenes y Capas.

- **Classic** conserva el fondo y es la opción inicial. La vista SVG de respaldo mantiene su fondo y omite el selector 3D.
- **Spatial Dust** añade partículas fijas en coordenadas 3D. Ajusta la intensidad, la densidad y el tamaño y gira el grafo para ver el paralaje.
- **Spatial Grid** añade una cuadrícula horizontal. Ajusta su intensidad, separación y desvanecimiento. Gira, desplaza y amplía el grafo para observar la perspectiva y el atenuado.

La selección y los valores de cada entorno se guardan en este navegador. Cambia de modo y recarga para comprobar que se recuperan los ajustes. En las fichas densas, abre **Ver más conexiones** para repetir la prueba con más entidades visibles.

## Capturas

Las seis primeras capturas usan Las Meninas en pantalla completa, con la misma cámara base y los ajustes iniciales.

| Tema   | Classic                                                                         | Spatial Dust                                                                 | Spatial Grid                                                                 |
| ------ | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Oscuro | [Captura](../output/playwright/graph-environment/las-meninas-dark-classic.png)  | [Captura](../output/playwright/graph-environment/las-meninas-dark-dust.png)  | [Captura](../output/playwright/graph-environment/las-meninas-dark-grid.png)  |
| Claro  | [Captura](../output/playwright/graph-environment/las-meninas-light-classic.png) | [Captura](../output/playwright/graph-environment/las-meninas-light-dust.png) | [Captura](../output/playwright/graph-environment/las-meninas-light-grid.png) |

[Selector abierto en tema claro](../output/playwright/graph-environment/las-meninas-selector.png).

[Dust antes](../output/playwright/graph-environment/dust-orbit-before.png) y [después de girar la cámara](../output/playwright/graph-environment/dust-orbit-after.png).

## Implementación

- `product-environment.ts` mantiene un objeto decorativo como máximo. Dust usa un búfer determinista y un shader de puntos que atenúa el tamaño y la opacidad según la profundidad. El control de densidad cambia el tramo activo del búfer.
- Grid usa un plano con coordenadas de mundo, líneas antialiasadas por derivadas y un desvanecimiento radial. Frente a `GridHelper`, el shader permite un horizonte desvanecido y separación ajustable con una única geometría de dos triángulos. La malla de soporte sigue la cámara en horizontal y las líneas conservan su posición en el espacio.
- `product-scene.ts` sincroniza y libera el entorno en la escena existente. Classic elimina el objeto y sus recursos. La escena reutiliza el renderer y el planificador de fotogramas. Los objetos ambientales quedan fuera de la proyección usada para seleccionar nodos y enlaces, del grafo de fuerzas y de la lógica de encuadre.
- `graph-scene.component.ts` aplica el fondo independientemente de la sincronización de nodos y enlaces. `graph.component`, `graph-controls-bar.component` y los catálogos ES/EN integran el selector en la barra existente.
- `graph-environment-preference.ts` y `graph-persistence.ts` conservan los dos grupos de ajustes en el almacenamiento local de preferencias.

## Verificación

Pasaron 91 pruebas dirigidas al grafo, incluida la exclusión mutua, la geometría determinista, la liberación de geometría y material, la persistencia, la separación respecto a la sincronización de escena y los controles por modo. La compilación de Angular pasó.

En Múnich, el recorrido Classic → Dust → Grid → Classic mantuvo posiciones, selección, filtros, cámara y los mismos lienzos. El búfer WebGL y el lienzo 2D devolvieron los mismos píxeles al volver a Classic. Dust y Grid añadieron una geometría cada uno. Al volver a Classic, el contador de geometrías recuperó su valor de referencia.

En Las Meninas se comprobaron rotación, desplazamiento y zoom con los tres modos. Con el fondo activo se comprobó el hover, el interruptor de imágenes, las etiquetas, la salida de pantalla completa y la expansión de 11 a 15 entidades. El filtro por tipo redujo las entidades visibles de 15 a 14 y el de relación redujo los enlaces de 14 a 7. La recarga recuperó el modo y los ajustes de ambos entornos.

## Rendimiento

Chrome en desarrollo con ANGLE/SwiftShader, ventana de 1440 × 1000 y búfer WebGL de 1440 × 901. Para cada modo se encuadró la misma escena, se calentó el renderer y se aplicó la misma secuencia de zoom alterno. Se midieron 102 intervalos entre comienzos de render por caso y las llamadas de `renderer.info.render.calls`. Se midieron también 350 ms de reposo por modo, tras estabilizar la escena.

Cada celda indica **FPS · mediana / p95 en ms · draw calls WebGL**.

| Grafo                             | Entidades / relaciones visibles | Classic                  | Spatial Dust             | Spatial Grid             |
| --------------------------------- | ------------------------------: | ------------------------ | ------------------------ | ------------------------ |
| Múnich                            |                           2 / 1 | 60 · 16,7 / 16,9 · 2     | 60 · 16,7 / 16,8 · 3     | 60 · 16,6 / 16,8 · 3     |
| Las Meninas                       |                         11 / 10 | 60 · 16,7 / 16,8 · 11    | 60 · 16,7 / 16,8 · 12    | 60 · 16,7 / 16,8 · 12    |
| Arte conceptual expandido         |                         66 / 83 | 60 · 16,7 / 16,8 · 66    | 60 · 16,7 / 16,9 · 67    | 60 · 16,7 / 17,0 · 67    |
| Representación expandido          |                         73 / 73 | 60 · 16,7 / 16,9 · 73    | 60 · 16,7 / 16,9 · 74    | 60 · 16,7 / 16,9 · 74    |
| Representación, segunda expansión |                         90 / 93 | 60 · 16,7 / 16,9 · 43–45 | 60 · 16,7 / 17,1 · 44–46 | 60 · 16,7 / 17,1 · 44–46 |

En los quince casos se registraron cero fotogramas durante el reposo. En Arte conceptual la llamada JavaScript a `renderer.render` tardó una mediana de 0,2 / 0,2 / 0,3 ms para Classic, Dust y Grid. En Representación con 90 entidades fue 0,3 / 0,4 / 0,4 ms. A esa densidad el grafo agrupa los nodos distantes y el número de llamadas cambia con el zoom. Estas cifras miden la llamada en CPU y la cadencia observada, con el límite de 60 Hz del ensayo. La GPU física y otros navegadores quedan pendientes de medición.

[Mediciones en JSON](../output/playwright/graph-environment/performance.json).

Dust ocupa un volumen finito alrededor del grafo. Con desplazamientos extremos se abandona ese volumen. El plano de Grid sigue el desplazamiento horizontal y se desvanece antes de su borde. Su referencia vertical permanece fija en el mundo.
