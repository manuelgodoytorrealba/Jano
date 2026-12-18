# Dante: contexto y lectura desde cero — 14 de noviembre de 2026

Petición: nutrir el contenido de la exposición de Dante con más contexto, ritmo y explicaciones concretas de las ideas abstractas, sin ampliar indiscriminadamente el corpus.

## Selección y decisiones editoriales

Se mantienen las 19 entidades originales y la investigación de 10 capítulos. Se revisan 9 entradas públicas ES/EN: artículo de entrada, Dante, Divina comedia, Infierno, contrapasso, ciclo original de Rauschenberg, edición de Doré de 1861, transferencia con disolvente y xilografía. Las otras 10 fichas permanecen intactas. Robert Rauschenberg, reutilizado desde el catálogo anterior, no se modifica.

El artículo mantiene nueve apartados y tres imágenes con sus pies. Las explicaciones sitúan primero la acción y después el concepto: extravío y guía; autor y viajero; círculo frente a canto; diferencia entre compasión y aprobación; persuasión y responsabilidad; dos tiempos en Ugolino; movimiento e inmovilidad en Lucifer. Se aclara que el diálogo entre artistas es una comparación expositiva, no un encuentro histórico.

Se añade contexto breve del papel político de Dante en Florencia, el destierro de 1302 y la composición durante el exilio, con referencia pública a Giuseppe Mazzotta, Yale, Lecture 1, sección 2. No se deducen motivaciones personales de cada condena ni se reduce el poema a venganza autobiográfica. Las lecturas visuales son propuestas, no intenciones demostradas de artistas.

En la investigación se conserva el texto, las fuentes y las imágenes anteriores, añadiendo puentes explicativos dentro de los mismos capítulos. Cada cambio crea una revisión nueva; no se reescriben revisiones anteriores. La investigación mantiene su idioma editorial original; las nueve fichas públicas se actualizan conjuntamente en ES/EN.

## Fuentes y trazabilidad

Paquete: artifacts/dante-claridad-20261114/. Snapshots públicos previos y snapshots SQL restringidos al corpus; patch.json con selección; prepare.py y add-context.py reproducen las dos fases desde la entrada inicial congelada. sources.json y grounding.json conservan fuentes, snapshots, hashes, párrafos y localizadores. Las incorporaciones de contexto histórico están registradas en grounding.json.

Fuentes consultadas: texto de Dante traducido por Longfellow en Project Gutenberg (dominio público); Fundación Canal; Robert Rauschenberg Foundation; Cornell University Library; Yale Open Courses, Lectures 1 y 3. Digital Dante devolvió acceso denegado y no se utilizó como texto consultado. La página de Casa di Dante no pudo abrirse completamente y no sostiene ninguna adición. No se elige una fecha exacta de enero para el exilio, donde las fuentes consultadas muestran discrepancias.

La consulta externa fortalece las explicaciones sin modificar Entities de identidad, Sources, SourceRefs, Citations, Relations, hechos estructurados ni conocimiento privado. El único cambio en entidades existentes son sus ensayos ES/EN y content español, conservando títulos y resúmenes. La referencia nueva a Yale se muestra dentro de la prosa y de la bibliografía del capítulo, sin crear una segunda fuente de verdad.

## Aplicación y comprobaciones

apply.cjs: transacción serializable, identidad explícita de base y destino, comparación optimista de los campos editados, bloqueo del corpus, idempotencia, protección de otros campos y de todas las revisiones anteriores. Primero simulación con ROLLBACK; después aplicación y repetición sin revisiones duplicadas. No hay cambios de código de producto, dependencias, imágenes ni esquema.

Local: aplicadas 9 entradas bilingües y 10 capítulos. La segunda lectura editorial añadió un único cambio de capítulo adicional para el contexto histórico; se conservan las 21 revisiones anteriores a esa fase. API: textos exactos, otras 10 entidades intactas, metadatos/bibliografía/grafo conservados, nueve hashes de imágenes, enlaces a entidades publicadas y exclusión de datos privados. La normalización de espacios finales del API y el orden no contractual de availableLocales no se confunden con cambios de contenido.

Navegador local: 18 visitas ES/EN y 10 capítulos, sin errores de ejecución ni desbordamiento a 390×844; cambio real ES→EN→ES con contexto histórico visible. Inspección visual de nueve fichas y un capítulo, con capturas adicionales de otros capítulos. No es una certificación editorial humana externa ni una prueba en Safari/iPhone físico.

Producción: aplicadas nueve entradas ES/EN y diez capítulos, creando diez revisiones nuevas y conservando las once anteriores. Repetición sin duplicados. API pública y navegador pasan (18 visitas ES/EN, diez capítulos y cambio real ES→EN→ES), con los mismos textos y garantías de conservación que en local. Healthchecks del release 1f53a302 correctos; sin despliegue de código. Backup coordinado previo: /srv/media/jano-backups/20261114T121646Z-1f53a302, con copia externa en backups/dante-claridad-20261114-production/production; SHA-256 de base y uploads verificados. No se hizo una restauración física ni una prueba de teléfono real.
