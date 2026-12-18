# Christian Louboutin: exposición, personas y colaboraciones

Ampliación solicitada y autorizada por el usuario para la base local y producción.
La exposición corresponde a Christian Louboutin, no a Louis Vuitton.

## Resultado

- 18 entidades nuevas; todas tienen imagen HERO, CARD y THUMBNAIL.
- 11 entidades existentes ampliadas en español e inglés; 23 entradas de contexto conservadas.
- 33 relaciones nuevas y 6 justificaciones existentes ampliadas en ambos idiomas.
- 15 fotografías distintas para las 18 entidades nuevas: algunas personas y sus obras comparten una imagen pertinente.
- Vídeo de backstage_fca añadido a Fuentes de L’Exhibition[niste] y de Dita Von Teese: https://www.youtube.com/watch?v=MyyIkPNYvno.

Las entidades nuevas son Lady Gaga, Rihanna, Taylor Swift, Beyoncé, Angelina Jolie,
Dolly Parton, Iya Traoré, Lisa Reihana, Imran Qureshi, Blanca Li, Olivier Gabet,
Whitaker Malem, el Design Museum de Londres, la retrospectiva de 2012, el calzado
de The Eras Tour, las botas de Cowboy Carter Tour, Malangeli y Me Dolly.

Se amplían Christian Louboutin, la maison, Dita, Roger Vivier, Kate Moss, Idris,
Sabrina, Walk a Mile in My Shoes, L’Exhibition[niste], Nudes y Fetish.

## Criterios editoriales

El dossier del Palais es la referencia para los dos hologramas de 2020: Dita e
Iya Traoré. Household documenta por separado la presentación holográfica de Dita
en el Design Museum en 2012. No se identifica un montaje con el otro.

La documentación distingue el encargo escénico (Swift, Beyoncé, Dita), la
colaboración creativa (Jolie, Idris y Sabrina), el homenaje nominal (Moss, Parton)
y la presencia en el Pop Corridor (Gaga, Rihanna). La inclusión en la exposición
no se convierte en una colección codiseñada. Blanca Li figura como colaboradora
sin atribuirle automáticamente la coreografía de los hologramas.

Se separan los cinco beneficiarios anunciados de Walk a Mile de 2021 y los seis
de la tercera cápsula de 2024. Las promesas de destino de beneficios no se presentan
como resultados financieros auditados. Se excluyen datos biográficos conflictivos
de la página del Design Museum y afirmaciones de premios no corroboradas del
perfil de Idris. El cargo de Gabet se identifica como el que tenía en 2020.

Las imágenes son fotografías de referencia con su procedencia; no se generan
retratos o piezas ficticias. Se comprobó visualmente la identidad de los retratos.
La extracción CMYK del PDF requería inversión antes de convertir a RGB. El retrato
de Blanca corresponde al objeto PPM de la página 19, no al JPEG de Tarek Shamma.
Las imágenes históricas del museo y los retratos contextuales están identificados.
No se afirma que tengan licencia abierta.

El vídeo se enlaza con su título y canal comprobados mediante YouTube oEmbed.
No se ha transcrito ni se le atribuyen citas o marcas de tiempo; los hechos sobre
los hologramas proceden del dossier institucional.

## Aplicación y respaldo

Artefactos reproducibles: `artifacts/louboutin-extension-20261018/`.
Incluyen manifiesto, imágenes con SHA-256, proposiciones editoriales con fuentes,
capturas institucionales, instantáneas de los campos previos, importador y pruebas.
El mapa de proposiciones no es una certificación formal del programa de
recuperación editorial ni modifica su estado o sus métricas.

La escritura utiliza transacción SERIALIZABLE, bloqueo asesor, comprobación de
la base esperada y comparación optimista de campos y traducciones. Los nodos de
contexto existentes y las imágenes anteriores se conservan. Se reutilizan fuentes
por URL y se comprueba que la repetición no crea duplicados.

No cambia código de aplicación, esquema ni release de contenedores (`6340e067`).
La copia de producción se crea mediante `infra/scripts/prod.sh backup`, usando
`infra/docker-compose.prod.yml`, con las escrituras detenidas y reinicio protegido.

- Local: `backups/louboutin-extension-20261018-local/`.
- Producción: `/srv/apps/jano/.deploy/backups/20261018T133254Z-6340e067/`.
- Copia fuera del servidor: `backups/louboutin-extension-20261018-production/`.
- SHA-256 de PostgreSQL y uploads verificados en la copia descargada.

## Verificación

La API local y la pública verifican los 52 nodos del recorrido, los textos exactos
en ambos idiomas de las 29 fichas afectadas, las 39 relaciones con sus dos
justificaciones, las fuentes esperadas, las funciones de imagen y los 15 archivos
publicados mediante SHA-256. El vídeo aparece una sola vez en cada una de sus dos
fichas y conserva `backstage_fca` como autor.

El recorrido de navegador, las comprobaciones de Fuentes, las capturas visuales,
el cambio de idioma y la vista móvil se conservan en los informes `*-browser.log`
y en `output/playwright/louboutin-extension-*.png`. Los 401 de `/api/auth/me` en
una sesión anónima son ajenos al contenido público.

Resultado final: 58 visitas verificadas en local y otras 58 en producción; cambio
de idioma correcto en ambos entornos. Vídeo visible en las dos fichas. Vista
móvil de 390 px sin desbordamiento en local y producción. Se revisaron visualmente
las diez fichas existentes seleccionadas, cinco fichas nuevas y el conjunto de
las quince imágenes. El informe consolidado es `verification.json`.

Entrada: https://jano.manuelgodoy.eu/entity/louboutin-exhibitionniste-2020.
