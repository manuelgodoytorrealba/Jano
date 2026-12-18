# Dante: lectura de los cantos e imágenes ampliables — 14 de noviembre de 2026

Se refuerza el artículo de entrada ES/EN y seis capítulos de la investigación existente, sin crear entidades ni extender el grafo. Se añaden seis lecturas breves: Infierno I.1–3; V.11–12; V.103; XXVI.118–120; XXXIII.75; XXXIV.139. Cada una contiene texto italiano, paráfrasis propia señalada, contexto de la voz y explicación concreta. No se presenta la voz de Francesca o Ulises como una instrucción universal del autor, ni el verso de Ugolino como prueba concluyente de canibalismo.

El artículo pasa de tres a siete imágenes. Se reutilizan archivos documentales existentes de Minos, consejeros fraudulentos, Ugolino en la torre y el dibujo original del canto I de Rauschenberg. Se conservan derechos y procedencia; no se identifica la reproducción de un dibujo original como la estampa offset expuesta en Madrid. La revisión visual corrige además el pie y la propuesta de observación de Francesca y Paolo: esa imagen muestra el encuentro recordado, no a los viajeros ni a los amantes en el viento. El capítulo de entrada incorpora una comparación visual con Rauschenberg.

## Tres comprobaciones diferentes

1. Documental: pasajes cotejados con el texto italiano completo de Project Gutenberg; identificación de canto, verso, hablante y secuencia narrativa. Refresco de diez fuentes existentes con respuesta 200; Gallica devuelve 403 y no se declara releída. Se mantienen las distinciones entre cifras y objetos: 34 dibujos originales frente a 35 offset anunciados por la exposición; ilustración histórica frente a ejemplar expuesto. Registro y snapshots en artifacts/dante-cantos-20261114/.
2. Editorial e integridad: ES/EN del artículo, seis capítulos exactos, enlaces publicados, otras 18 entradas y cuatro capítulos sin cambios, metadatos, fuentes y relaciones conservados; nueve hashes de imágenes. Importación serializable con comparación optimista, simulación ROLLBACK, seis revisiones nuevas y protección de las 21 revisiones anteriores en producción. No se modifican conocimientos privados ni el esquema.
3. Producto: 23 pruebas en cuatro archivos y compilación de producción. En Chromium se abren y cierran las siete imágenes del artículo y su portada; las diez aperturas de capítulo se prueban a 390 y 1440 px. Se comprueba carga real, encaje del diálogo y Escape en escritorio. Se corrige el tamaño cero de imágenes lazy y el desbordamiento de enlaces en móvil.

No son tres certificaciones humanas independientes. No se prueba un iPhone/Safari físico ni una restauración física de las copias.

## Ampliación compartida

Se reutiliza el diálogo nativo existente con cierre accesible y créditos; no se añade dependencia. El mismo estilo se aplica a imágenes del texto, portada de artículo y apertura de capítulo. La apertura de capítulo móvil deja de ser una imagen sin interacción y gana el botón de ampliar de 44 px. Los archivos de producto se encuentran en frontend/src/app/shared/article-reading/ y frontend/src/app/features/research-publication/.

Código: aebbb8489548 y corrección de reserva de espacio 908ecd42047c. Despliegue final y comprobaciones públicas se registran en el paquete operativo.

Producción final: 908ecd42047c, healthchecks y smoke correctos. API confirma artículo bilingüe, seis capítulos, otros contenidos y nueve imágenes intactos. Repetición sin revisiones nuevas. Navegador público: 16 aperturas del artículo (portada y siete imágenes a dos anchos), apertura de capítulo móvil y cambio real EN→ES; sin errores de ejecución. Las respuestas 401 de auth/me son esperadas para la sesión anónima. Copia previa a código y edición: /srv/media/jano-backups/20261114T141301Z-aebbb8489548, réplica externa en backups/dante-cantos-20261114-production/20261114T141301Z-aebbb8489548; ambos SHA-256 comprobados en ambos sitios. Segundo backup oficial antes de la corrección de espacio: /srv/media/jano-backups/20261114T141728Z-908ecd42047c.
