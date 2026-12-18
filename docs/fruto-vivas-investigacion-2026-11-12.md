# Fruto Vivas: investigación y recorrido de obras

Preparado el 12 de noviembre de 2026 a petición del usuario. Estado: publicado en producción por petición expresa posterior del usuario («Ponlo en producción»). Los borradores locales originales se conservan.

## Acceso

- Research Studio: http://localhost:4200/admin/research/fv26-research-fruto-vivas
- Paquete documental: `artifacts/fruto-vivas-20261112/`.
- Lectura independiente: `investigacion.md`, `articulo.es.md`, `articulo.en.md`, `obras.es.md`.

## Contenido

- Doce capítulos investigadores en español y 24 preguntas de estudio.
- Artículo «Fruto Vivas: aprender a habitar entre estructura, clima y vida», ES/EN.
- Diez fichas ES/EN, todas WORK/ARTWORK: Hotel Moruco, Club Táchira, casa de Inocente Palacios en Río Chico, Quinta El Palmar, iglesia del Divino Redentor, Quinta Café, casa del Dr. Marín, Alcaldía de Girardot, Árbol para Vivir de Lechería y Pabellón de Hannover / Flor de Venezuela.
- El pabellón y su reinstalación son una obra con distintas fases, no entidades duplicadas.
- Veinte relaciones curatoriales ES/EN, diez entre edificios y diez desde el artículo.
- Veintidós materiales URL de Biblioteca, asociados a los capítulos y pendientes de preparación del lector; no se simula texto completo preparado.
- Veintidós referencias asociadas; distinguen fuentes consultadas, registros bibliográficos y referencias pendientes de lectura íntegra.
- Cuatro fotografías con crédito y licencia Commons; seis edificios pendientes de imagen. No se sustituyen por imágenes genéricas.

La investigación cruza material y oficio, encargo, cubierta y paisaje, umbral, estructura límite, vivienda colectiva, institución pública y mantenimiento. Las interpretaciones y propuestas de observación no se presentan como resultados medidos. Las conexiones no establecen influencia histórica.

## Conflictos y límites

`conflicts.json` conserva siete incidencias: cubierta del Club Táchira; datación de Moruco; fases del Divino Redentor; conclusión de casa Marín; encargante y entrega de Lechería; identificación bibliográfica de la tesis; cómputo cronológico de El Palmar. Las proposiciones controvertidas no rellenan fechas o especificaciones canónicas.

`claim-map.json` conserva proposiciones ES/EN de las fichas, localizadores, instantáneas o notas de consulta y huellas SHA-256. Los capítulos tienen fuentes explícitas y límites de lectura. El mapa no constituye certificación editorial: falta revisión semántica humana exhaustiva a nivel de cada oración, lectura de documentos completos pendientes y trabajo de campo.

No se ha leído íntegramente el artículo técnico CSIC ni la tesis; sus resultados específicos no se trasladan al texto. Los catálogos de libros permiten localizar obras escritas, no se usan como si sus capítulos hubiesen sido leídos.

## Persistencia y verificación

Se reutilizó el modelo existente, sin cambiar aplicación, esquema o dependencias. Investigación ACTIVE, entidades y relaciones canónicas DRAFT; Research Entities y Relations PENDING. Los textos de capítulos están en `ResearchDraft.workingContent`, sin revisiones aceptadas creadas por IA. Las fuentes públicas y el conocimiento privado conservan su separación.

El importador es transaccional, restringido a base local y no sobrescribe registros existentes. Prueba por defecto con ROLLBACK; `--apply` conserva el lote; repetir compara datos y no duplica. Verifica identidades, tipos, idiomas, referencias, hashes y ausencia de enlaces Rich Text a entidades sin publicar. Copia previa: `backups/fruto-vivas-20261112-local/database.dump` (permisos privados). Sólo se agregan archivos de imagen bajo un directorio nuevo, sin reemplazar uploads previos.

API local: once entidades, 22 traducciones exactas, doce borradores, 24 preguntas, veinte relaciones pendientes, 22 referencias y cuatro imágenes comprobadas por hash. Las rutas públicas excluyen estos borradores. La aplicación pública y las investigaciones anteriormente publicadas no cambian. La cobertura ES/EN no se etiqueta como EDITORIAL_VERIFIED_BILINGUAL.

Navegador local: los doce capítulos renderizan su texto en el editor del Studio. Las pruebas se conservan en `local-browser.log` y capturas bajo `output/playwright/fruto-vivas-*`.

Artículo: comprobada en navegador la disponibilidad de los textos ES y EN al alternar pestañas; el API confirma las 22 traducciones exactas. Sesión temporal de verificación retirada.

## Publicación en producción

- Investigación: https://jano.manuelgodoy.eu/research/fv26-research-fruto-vivas
- Artículo: https://jano.manuelgodoy.eu/entity/fruto-vivas-aprender-a-habitar
- Autorización y selección editorial: `publication-decision.json`, `publication.json`.
- Importación productiva: `publish.cjs`, restringida a contenedor de producción y destino explícito. Prueba transaccional previa y repetición sin duplicar ni sobrescribir registros ajenos.
- Aplicación existente: release `314bbde89085`; no cambios de código, dependencias ni esquema.
- Copia coordinada previa: `/srv/apps/jano/.deploy/backups/20261112T205111Z-314bbde89085/`.
- Copia local externa al servidor: `backups/fruto-vivas-20261112-production/`.

Se publicaron once entidades WORK (diez edificios y el artículo), 22 traducciones, veinte relaciones curatoriales y doce revisiones inmutables de capítulos. La publicación selecciona narrativa y bibliografía; las evidencias, claims, notas privadas y materiales del Studio no salen por la API pública. Las relaciones REVIEWED expresan selección editorial autorizada, no demostración de influencia ni certificación experta.

API pública: comprobadas once entidades, 22 traducciones exactas, veinte relaciones ES/EN, doce capítulos completos, 22 fuentes, cuatro imágenes por SHA-256 y presencia en el índice. Se conservan las siete discrepancias y la advertencia de referencias no leídas íntegramente. Seis edificios continúan sin imagen; no se han completado con imágenes genéricas.

Copia externa comprobada: `database.dump.sha256` y `uploads.tar.gz.sha256` pasan. Prueba transaccional repetida en producción sin duplicados; comprobaciones de salud y smoke público del release existente correctas.

Navegador en producción: 22 visitas de entidad (once ES y once EN), imágenes cargadas, doce capítulos navegables, once tarjetas de conexión, 22 fuentes y lector móvil sin desbordamiento horizontal. Inspección visual de las once páginas de entidad y del lector móvil. Capturas y resultado en `production-browser.json` / `output/playwright/fruto-prod-*`. Los errores de selector de los primeros intentos se resolvieron esperando hidratación y utilizando el lector por capítulos real; no exigieron cambios de aplicación.

## Ampliación visual — 13 de noviembre de 2026

Solicitud: completar imágenes de las obras existentes, ilustrar artículo e investigación y ampliar el corpus con casas menos difundidas. Se mantiene la restricción de entidades exclusivamente de obras.

- Se completan Hotel Moruco, Casa de Inocente Palacios, Quinta El Palmar, Divino Redentor, Quinta Café y Casa del Dr. Marín.
- Se incorporan Casa Riccio, Casa Furiati, El Tarantín y Unimóvil 305: 14 obras y un artículo, con imagen principal en las 15 fichas. Riccio y Unimóvil incorporan una segunda vista.
- 12 archivos nuevos; 16 imágenes del corpus con índice visual y paleta usando el servicio existente, sin cambiar modelos ni configuración.
- Artículo ES/EN con 12 imágenes por idioma, colocadas junto a los párrafos correspondientes. Investigación de 14 capítulos, todos ilustrados, con dos capítulos nuevos; 30 relaciones curatoriales y 29 fuentes públicas.
- No se añaden personas, conceptos o movimientos. Comparaciones de navegación, sin inferir influencia ni identidad de sistemas.

Paquete reproducible: `artifacts/fruto-vivas-visual-20261113/`. `extension.json` contiene la selección pública; `claim-map.json` conserva párrafos ES/EN, fuentes públicas, localizadores y huellas. `media.json` conserva créditos, derechos declarados, páginas de origen y hashes. `update.cjs` aplica una transacción con comparación optimista de los campos que modifica, detecta identidades repetidas, permite simulación y repetición. `index.cjs` limita la indexación a los 16 archivos explícitos y verifica sus hashes antes de analizar.

Fuentes añadidas: Rosa Remón Royo / Arquitectura y Empresa (Riccio, 2017); Massiel Quero / La Prensa de Lara (Furiati, 03-11-2026); Roberto Malaver y Lheorana González / La Inventadera (Unimóvil, 22-08-2026); Teresa Ovalles Márquez / La Inventadera (conservación, 22-08-2026); Domingo Acosta / ANIH (diapositiva 9, El Tarantín); Wilver Contreras Miranda / Academia de Mérida; ficha 315 de Guía de Caracas (Casa Marín).

Límites documentales: Riccio presenta fechas de proyecto discrepantes (1991/1992); El Tarantín, 1975/1976. No se fija año único de terminación ni se cambian campos cronológicos del núcleo. La foto de Furiati acompaña una denuncia de intervenciones del 03-11-2026: no representa la casa original intacta ni una inspección independiente de su estado posterior. La fotografía histórica de El Tarantín conserva su resolución original de 570×382. Las imágenes documentales con derechos reservados no se etiquetan como Creative Commons ni se afirma una autorización adicional. Créditos colectivos se conservan como colectivos, sin inventar un fotógrafo individual. No se mezclan Unimóvil 305 con la segunda casa de 1999 del reportaje de Carrizal.

Verificación: simulación antes de escribir y repetición después sin duplicados; API pública local y producción (15 fichas, 30 traducciones exactas, 14 capítulos, 30 relaciones, 29 fuentes, 12 archivos nuevos con hashes coincidentes, sin exposición de datos privados de Research). Navegador: 30 visitas de entidades por entorno, ES/EN; 14 capítulos con imágenes decodificables; pestañas de conexiones y fuentes; móvil 390×844 sin desbordamiento horizontal. Las comprobaciones son de integridad, cobertura y renderizado, no certificación editorial experta ni mediciones ambientales.

Producción mantiene release de aplicación `314bbde89085`. Se preservan las 12 revisiones publicadas anteriores y se crean nuevas revisiones para los capítulos ilustrados. Backup coordinado antes de escribir: `/srv/apps/jano/.deploy/backups/20261113T085052Z-314bbde89085/`; copia fuera del servidor en `backups/fruto-vivas-visual-20261113/production/`, hashes de base de datos y archivos verificados. Snapshot editorial anterior comparado con la publicación original: no había ediciones intermedias que sobreescribir. La copia local tenía un cliente de Prisma desactualizado; se regeneró para recuperar su arranque, sin cambios de esquema ni código de producto. Su frontend Docker conserva un bundle anterior; el navegador de producción verifica la UI publicada vigente.

Comprobación final adicional: las 16 imágenes quedan indexadas tanto en local como en producción. Una búsqueda en producción con la propia fotografía de Riccio devuelve Casa Riccio; una consulta de texto filtrada por un color de su paleta también. Se elimina la consulta de imagen efímera al terminar. La API de entidades no expone los descriptores visuales ni sus vectores. Healthchecks y smoke tests públicos pasan después de la actualización.

## Sostenibilidad como hilo conceptual — 13 de noviembre de 2026

Solicitud posterior: conectar las obras con sostenibilidad y explicar cómo se relaciona con sus decisiones de diseño. Se reutiliza la entidad canónica publicada `sostenibilidad` (`cmsvvxjyp01j785sjcshh5uka`), sin duplicarla ni modificar su definición. Esta petición autoriza expresamente la conexión con ese concepto, ampliando la restricción inicial de un corpus de obras.

Se añade una sección específica ES/EN a las 14 obras: oficio y duración (Moruco); cubierta y espacio compartido (Club Táchira); materiales y trabajo (Palacios); vida útil y cambio de uso (El Palmar); espacio colectivo (Divino Redentor); filtros y umbral climático (Quinta Café); componentes y reparación como pregunta de estudio (Marín); utilidad cívica (Girardot); ventilación, protección solar y estructura (Lechería); adaptación y segunda vida (Flor de Venezuela); relación con el terreno (Riccio); conservación de materiales y saberes (Furiati); organización material como lectura visual (El Tarantín); intención de desmontaje y traslado según testimonio (Unimóvil 305).

Se conserva íntegro el texto anterior y las imágenes. Resúmenes, títulos y cronologías permanecen intactos. El artículo añade una síntesis ES/EN y el capítulo 11 de balance añade el marco conceptual; se crea una revisión nueva, preservando las anteriores. No cambian los otros 13 capítulos.

14 conexiones canónicas `RELATED_TO` se clasifican como `RELATION_NAVIGATIONAL_ONLY`: lecturas específicas y explícitas, no intenciones históricas deducidas ni certificaciones ambientales. El artículo tiene una conexión `ABOUT_CONCEPT`, porque su nuevo apartado aborda expresamente sostenibilidad. Justificaciones bilingües y citas a fuentes públicas ya existentes. El grafo de Research incorpora una referencia al concepto canónico y las 15 conexiones: 16 nodos y 45 relaciones, manteniendo 14 capítulos. No se crean nuevas entidades canónicas, fotografías ni fuentes; no cambia la definición del concepto ni sus relaciones previas con otras obras.

Fuentes: documentación pública consultada del paquete anterior, lectura de Roberto Segre sobre la propuesta bioclimática y material de Vivas, descripción de Begoña Uribe sobre Lechería, archivos de Fundación Arquitectura y Ciudad, Guía de Caracas, historia parroquial, testimonio de Ricardo Vargas en La Inventadera y denuncia patrimonial fechada de Furiati. En Lechería se parafrasean únicamente estrategias descritas de ventilación, retranqueos y optimización material; no se trasladan al resto de obras ni se convierten en cifras de resultados. En los casos sin documentación energética, la lectura se plantea desde uso, mantenimiento o conservación, sin inventar sistemas de ahorro. No se afirman balances de carbono, temperaturas, certificaciones ni beneficios medidos sin datos.

Paquete `artifacts/fruto-vivas-sostenibilidad-20261113/`: entrada inmutable `before-publication.json`, selección y relaciones `patch.json`, mapa de afirmaciones/lecturas ES/EN y localizadores `claim-map.json`, snapshots independientes de local y producción, `apply.cjs` con transacción serializable, detección de ediciones intermedias, comparación optimista y simulación/repetición. La aplicación limita las escrituras a los ensayos, enlaces de fuente adicionales, conexiones explícitas solicitadas y una revisión del capítulo. No modifica la estructura de la aplicación ni su release `314bbde89085`.

Verificación local: API pública comprueba las 15 fichas en ambos idiomas, las 15 conexiones exactas, navegación inversa desde el concepto, conservación de imágenes/resúmenes y de los otros 13 capítulos, 16 nodos/45 relaciones de Research y ausencia de datos privados. Playwright: 30 visitas ES/EN, enlaces renderizados al concepto, concepto visible en conexiones de la investigación, navegación desde móvil y ausencia de desbordamiento a 390×844; capturas de las 15 fichas revisadas. Cobertura y comprobaciones de integridad no equivalen a certificación editorial experta.

Backup coordinado antes de escribir en producción: `/srv/apps/jano/.deploy/backups/20261113T090955Z-314bbde89085/`, con copia fuera del servidor en `backups/fruto-vivas-sostenibilidad-20261113/production/`. No se realizan cambios de esquema.

Verificación final de esta ampliación: API y navegador de producción pasan con los mismos resultados que en local (30 visitas ES/EN, navegación al concepto en móvil, 15 conexiones nuevas y concepto visible en investigación). Repetición del importador sin duplicados ni reescritura de revisiones anteriores. Hashes del backup de base de datos y uploads verificados fuera del servidor. Healthchecks y smoke tests públicos pasan después de publicar.
