# Atlas visual de la moda masculina

Publicación solicitada por el usuario el 18 de octubre de 2026. El usuario también
canceló expresamente la función de sonido del inicio.

## Resultado

- Investigación pública: https://jano.manuelgodoy.eu/research/mw26-research-moda-masculina
- Artículo de entrada: https://jano.manuelgodoy.eu/entity/moda-masculina-atlas
- 76 entidades nuevas, todas publicadas, con versiones completas ES/EN e imagen.
- 33 piezas, 10 conjuntos, 21 conceptos/estilos, 9 diseñadores, 2 exposiciones y
  1 artículo. Los perfiles se limitan a contribuciones documentadas.
- 239 relaciones publicadas con explicación ES/EN y cita documental.
- 54 archivos fotográficos/documentales, 85 asociaciones de imagen, 48 fuentes.
- 76 afirmaciones/síntesis de investigación con 90 enlaces de evidencia. Las
  versiones de fuente conservan el SHA-256 de la instantánea consultada.
- 15 apartados: doce capítulos de síntesis y tres catálogos razonados. Unas
  14.200 palabras en español en el dossier, con 401 enlaces internos renderizados.

El núcleo incluye sastrería, esmoquin, chalecos históricos, blazer, Chesterfield,
denim, Levi’s 501, Perfecto, G9, trench, polos, sudaderas, chándal, Dr. Martens,
Oxford, mocasines, punto, accesorios, T-Kimono, agbádá, kurta y diseño contemporáneo.
Se desarrollan Ivy/preppy, sportswear, workwear, streetwear, hip-hop, mod, punk,
biker, dandismo, vanguardia y conceptos de silueta, capas, material e identidad.

## Criterio documental

Las fichas del V&A aportan objetos, atribuciones, materiales y fechas. LACMA aporta
Reigning Men, macaroni y zoot suit; el Museum at FIT aporta Ivy Style. Los archivos
de Schott, Baracuta, Burberry, Champion, G.H. Bass, Lacoste y Levi Strauss se
identifican como historias corporativas.

La selección es curatorial, no un ranking universal. Se diferencian las fechas de
patente, modelo, espécimen y exposición. Las comparaciones editoriales no se
presentan como influencia o colaboración históricas. Las imágenes mantienen
procedencia y crédito; no se afirma dominio público donde no está acreditado.
Los diseñadores se ilustran mediante obras atribuidas y el texto lo declara.
Algunas fotografías son detalles o conjuntos expositivos; las fichas explican
esos límites y distinguen componentes de autores diferentes.

ResearchProject no tiene tabla de traducciones. Se usa su publicación existente
para el dossier en español; las 76 entidades canónicas sí tienen ES/EN. No se
crean modelos ni se reinicia el esquema. Las evidencias privadas permanecen fuera
de la API pública; las fuentes bibliográficas son públicas.

## Paquete y validación

Paquete local: `artifacts/menswear-20261018/`. Incluye `manifest.json`,
`claim-map.json`, instantáneas de fuentes, imágenes, scripts de adquisición,
generación e importación y verificaciones de API/navegador. El importador realiza
prueba transaccional por defecto; `--apply` confirma. Comprueba destino, tipos,
duplicados, traducciones, enlaces, imágenes servidas y revisiones. La repetición
conserva las entidades y relaciones existentes del lote. No modifica otros lotes.

Pruebas de API en local y producción: las 76 entidades, 152 traducciones exactas,
239 relaciones, 54 imágenes mediante SHA-256, 48 fuentes, 15 apartados y aparición
en el índice público. Navegador: muestras en ES/EN, todas las imágenes del catálogo,
contenido, mapa, fuentes y vista móvil. Las capturas se guardan bajo
`output/playwright/menswear-*` y los resultados en el paquete.

La retirada del sonido corresponde al commit `f60c2a1e`, desplegado y verificado
en producción. Se retiraron servicio, controles, estilos, llamadas y traducciones
de las tres variantes. Las 31 pruebas del feed pasaron. El frontend local también
se reconstruyó para aplicar la retirada; no se añadieron opciones de sonido.

## Copias coordinadas

- Local: `backups/menswear-20261018-local/`.
- Producción antes de los datos:
  `/srv/apps/jano/.deploy/backups/20261018T191432Z-f60c2a1e/`.
- Copia fuera del servidor:
  `backups/menswear-20261018-production/`, con checksums verificados.
- Paquete documental en producción:
  `/srv/apps/jano/.deploy/research/menswear-20261018/`.

Se detuvieron las escrituras del backend durante las copias y se guardaron base
de datos y uploads conjuntamente. Ningún secreto de acceso forma parte del lote.
