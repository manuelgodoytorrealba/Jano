-- Selección manual de lecturas comparadas del catálogo público. Las preguntas
-- expresan motivos de comparación, sin afirmar autoría, influencia o causalidad.
-- psql -v ON_ERROR_STOP=1 -f recorridos-20261216.sql  (ensayo, ROLLBACK)
-- Añadir -v apply=true para aplicar tras comprobar el catálogo y su copia.
\set ON_ERROR_STOP on
\if :{?apply}
\else
  \set apply false
\endif
BEGIN;
CREATE TEMP TABLE itineraries (origin text, destination text, es text NOT NULL, en text NOT NULL,
  PRIMARY KEY(origin,destination), CHECK (origin<>destination AND length(es)>20 AND length(en)>20)) ON COMMIT DROP;
COPY itineraries FROM STDIN WITH (FORMAT text,DELIMITER '|');
agua|andy-goldsworthy-ice-arch|Recorre el borde del arco. ¿Qué parte del dibujo desaparecería primero con el deshielo?|Follow the edge of the arch. Which part of the drawing would disappear first as the ice melts?
agua|impresion-sol-naciente|Tapa el sol y busca su reflejo. ¿Cómo reconoces la superficie del agua?|Cover the sun and look for its reflection. How can you recognise the surface of the water?
agua|agua-politica|¿Qué queda fuera de una vista del agua si desconocemos quién puede usarla?|What does a view of water leave out if we do not know who has access to it?
lucifer-en-dante|andy-goldsworthy-ice-arch|Imagina el deshielo. ¿Qué queda libre en una imagen y qué pierde su apoyo en la otra?|Imagine the thaw. What is set free in one image and what loses its support in the other?
moda-masculina-atlas|moda-masculina-jeans501|Empieza por los bolsillos y las costuras. ¿Qué gestos permite el corte de un pantalón?|Start with pockets and seams. What movements does the cut of a pair of jeans allow?
moda-masculina-atlas|moda-masculina-silhouette|Sigue la línea del hombro hasta el bajo. ¿Dónde termina el cuerpo y empieza la forma del traje?|Follow the shoulder line down to the hem. Where does the body end and the shape of the suit begin?
moda-masculina-atlas|moda-masculina-armani-suit|¿Qué le ocurre a la línea del traje cuando la tela cae con más libertad?|What happens to the outline of a suit when the cloth hangs more freely?
moda-masculina-silhouette|margiela-escala|Compara hombros y mangas. ¿Cuándo deja una prenda de tomar el cuerpo como medida?|Compare shoulders and sleeves. When does a garment stop taking the body as its measure?
margiela-escala|cuerpo|¿Qué cuerpo imaginas dentro de una prenda al cambiar su escala?|What body do you imagine inside a garment when its scale changes?
academia|canon|¿Quién elige los modelos que un estudiante aprende a copiar?|Who chooses the models that a student learns to copy?
canon|david-de-miguel-angel|¿Qué se pierde si usamos un solo cuerpo como medida de belleza?|What is lost when we use a single body as the measure of beauty?
accesibilidad|discapacidad|Recorre mentalmente una sala desde la entrada hasta la cartela. ¿Qué barreras encuentras?|Picture a route from the entrance of a gallery to a wall label. What barriers do you encounter?
accesibilidad|museo|¿Cómo cambiaría la visita si hubiera que conocer la obra a través del tacto o de la voz?|How would a visit change if you had to encounter the work through touch or voice?
activismo|margiela-aids-tshirt|¿A quién alcanza un mensaje cuando quien lleva la prenda sale a la calle?|Whom does a message reach when the person wearing it steps into the street?
aire|andy-goldsworthy-roof|Mira la abertura. ¿Cómo se dibuja un volumen de aire con un borde de piedra?|Look at the opening. How does a stone edge draw a volume of air?
alegoria|libertad-guiando-al-pueblo|¿Qué convierte a una figura que avanza entre otras en la imagen de una idea?|What makes a figure moving among others stand for an idea?
amsterdam|rembrandt|Al mirar un retrato, ¿qué pistas buscarías sobre la vida urbana fuera del encuadre?|Looking at a portrait, what clues would you seek about city life outside the frame?
ana-mendieta|huella|¿Cómo se reconoce un cuerpo cuando sólo se conserva su contorno?|How do we recognise a body when only its outline remains?
huella|andy-goldsworthy-earth-wall|¿Puedes distinguir la marca de una herramienta de la de una raíz?|Can you tell the mark of a tool from that of a root?
animal|la-feria-de-caballos|Compara las patas de los caballos. ¿Qué movimiento une al grupo?|Compare the legs of the horses. What movement holds the group together?
archivo-vivo|archivo|¿Quién puede añadir una voz al archivo y cambiar la lectura de lo que ya guarda?|Who can add a voice to the archive and change how its holdings are read?
arquitectura-domestica|villa-savoye|Traza el recorrido entre el acceso y la terraza. ¿Dónde te detendrías a vivir la casa?|Trace the route from the entrance to the terrace. Where would you pause to inhabit the house?
bauhaus|edificio-bauhaus-dessau|¿Qué puede decirte la distribución de los talleres sobre una forma de enseñar?|What can the arrangement of workshops tell you about a way of teaching?
berlin|calle-de-berlin|Sigue las miradas de quienes pasan. ¿La calle permite encontrarse o separa a las figuras?|Follow the glances of passers-by. Does the street bring the figures together or keep them apart?
bogota|espacio-publico|Piensa en una plaza de Bogotá. ¿Qué usos de la calle caben en la imagen de una capital?|Picture a square in Bogotá. Which uses of the street fit into the image of a capital city?
censura|libertad-guiando-al-pueblo|Si se impidiera ver esta imagen, ¿qué gestos políticos dejarían de circular con ella?|If this image were kept from view, which political gestures would stop circulating with it?
ceramica|fuego|¿Cómo distinguirías en la superficie de una pieza la huella de la mano y la de la cocción?|How might you distinguish the marks of the hand from those of firing on a vessel?
fuego|fundicion|Compara la acción del calor sobre el barro y sobre el metal. ¿Cuándo se puede fijar una forma?|Compare the action of heat on clay and metal. At what stage can a form be fixed?
claroscuro|judith-y-su-doncella|Busca la zona más iluminada y sigue el paso de la luz a la sombra. ¿Qué gesto descubres?|Find the brightest area and follow the shift towards shadow. Which gesture do you discover?
clima|fruto-vivas-arbol-para-vivir-lecheria|¿Dónde te protegerías del sol y por dónde podría circular el aire?|Where would you shelter from the sun and where might air flow?
como-mirar-la-guerra-en-el-arte|guernica|Antes de buscar una explicación, localiza una boca abierta y sigue la dirección del grito.|Before looking for an explanation, find an open mouth and follow the direction of the cry.
conservacion|restauracion|¿En qué momento proteger una superficie exige intervenir en lo que vemos?|When does protecting a surface require changing what we see?
conservacion|andy-goldsworthy-ice-arch|Si desaparece el arco, ¿qué conserva la fotografía y qué resulta imposible guardar?|If the arch disappears, what does the photograph preserve and what is impossible to keep?
cuerpo-politico|el-cuerpo-en-el-siglo-xx|¿Qué postura podría leerse como una negativa a obedecer?|Which posture might be read as a refusal to obey?
el-cuerpo-en-el-siglo-xx|las-dos-fridas|Compara las manos, los vestidos y los corazones. ¿Qué une a estos dos cuerpos?|Compare the hands, dresses and hearts. What joins these two bodies?
cultura-popular|campbells-soup-cans|¿A qué distancia dejas de leer una marca y empiezas a ver un patrón?|At what distance do you stop reading a brand and start seeing a pattern?
danza|ritmo|Imagina que repites un paso. ¿Qué cambia al intercalar una pausa?|Imagine repeating a step. What changes if you insert a pause?
ritmo|andy-goldsworthy-wood-line|Sigue la curva por tramos. ¿Dónde se acelera el movimiento de tu mirada?|Follow the curve in sections. Where does your eye speed up?
delhi|territorio|¿Qué límites de una ciudad mostrarías si dibujaras Delhi desde un trayecto cotidiano?|Which city boundaries would you show if you drew Delhi from a daily journey?
territorio|paisaje|¿Qué frontera administrativa no puede verse desde este punto de vista?|Which administrative border would be invisible from this viewpoint?
derechos-culturales|participacion|¿Quién decide qué se expone y quién tiene la posibilidad de responder?|Who decides what goes on display and who has the chance to respond?
participacion|mural|¿Cómo cambiaría una pared si quienes la atraviesan cada día eligieran sus imágenes?|How might a wall change if people who pass it daily chose its images?
digital|inteligencia-artificial|Al comparar dos imágenes digitales, ¿qué necesitarías saber para reconstruir cómo se hicieron?|When comparing two digital images, what would you need to know to reconstruct their making?
inteligencia-artificial|autoria|¿Qué decisiones sobre selección y descarte permiten identificar una intervención humana?|Which choices about what to keep or discard help identify human intervention?
diseno-grafico|tipografia|Lee desde lejos. ¿Qué información recibes antes de reconocer las palabras?|Read from a distance. What information reaches you before you recognise words?
tipografia|lunar-caustic|¿Qué orden de lectura sugieren el tamaño y la dirección de las letras?|What reading order do letter size and direction suggest?
distopia|utopia|¿Para quién sería deseable vivir en la ciudad imaginada y quién quedaría fuera?|Who would want to live in the imagined city and who would be left out?
distopia|la-ciudad-al-final-del-mundo|Busca un lugar habitable en la imagen. ¿Qué te permite imaginar que alguien podría seguir allí?|Look for a habitable spot in the image. What suggests that someone could stay there?
_draft-b358f61f-dce5-489e-8b19-d143ef7f57aa|cuidado|¿Qué gestos de cuidado se vuelven visibles cuando se representa la maternidad?|Which gestures of care become visible when motherhood is depicted?
duelo|muerte-y-memoria-visual|¿Cómo puede una imagen hacer presente a una persona ausente sin mostrar su rostro?|How can an image make an absent person present without showing their face?
muerte-y-memoria-visual|andy-goldsworthy-garden-of-stones|¿Qué cambia en un lugar de memoria cuando lo que crece necesita cuidados constantes?|What changes in a place of memory when growth requires constant care?
edad-antigua|partenon|¿Qué parte de la experiencia de un templo podrías reconstruir a partir de sus columnas?|How much of the experience of a temple could you reconstruct from its columns?
escala|margiela-doll-sweater|Observa el grosor del punto. ¿Qué tamaño de cuerpo sugiere cada detalle?|Look at the thickness of the knit. What size of body does each detail suggest?
escuela|bauhaus|¿Qué aprenderías al compartir un taller con personas de otras disciplinas?|What might you learn by sharing a workshop with people from other disciplines?
espacio|las-meninas|Localiza la puerta del fondo y el espejo. ¿Dónde habría que situar al espectador?|Find the doorway at the back and the mirror. Where would the viewer have to stand?
esperanza|libertad-guiando-al-pueblo|¿A dónde apuntan las miradas que se alzan por encima de los cuerpos caídos?|Where do the gazes rising above the fallen bodies point?
exposicion|infierno-dante-exposicion-madrid-2026|Si cambiaras el orden de las imágenes, ¿cómo cambiaría el relato de la visita?|If you changed the order of the images, how would the story of the visit change?
exposicion-internacional-del-surrealismo-1938|manifiesto-del-surrealismo|¿Cómo trasladarías a una sala una propuesta formulada por escrito?|How would you bring a proposal made in writing into a gallery?
manifiesto-del-surrealismo|surrealismo|¿Qué distancia encuentras entre un programa escrito y una imagen que se vincula al movimiento?|How far apart are a written programme and an image associated with the movement?
folclore|patrimonio-inmaterial|¿Qué se transmite de una generación a otra cuando cambia la manera de celebrar una fiesta?|What passes from one generation to the next when the way a festival is celebrated changes?
patrimonio-inmaterial|ritual|¿Qué parte del gesto sólo se aprende al repetirlo con otras personas?|Which part of a gesture can only be learnt by repeating it with others?
fragmento|partenon|¿Qué te permite reconstruir una pieza aislada y qué necesitas conocer de su emplazamiento?|What can you reconstruct from an isolated piece and what must you know about its setting?
frontera|frontera-colonial|¿Quién dibuja la línea de un mapa y qué recorridos quedan cortados por ella?|Who draws a line on a map and which journeys does it interrupt?
frontera-colonial|colonialismo|¿Qué indicios permitirían distinguir un límite impuesto de una frontera negociada?|What clues might distinguish an imposed boundary from a negotiated border?
globalizacion|moda-masculina-jeans501|Sigue una prenda desde el hilo hasta la tienda. ¿Qué lugares faltan en la etiqueta?|Follow a garment from thread to shop. Which places are missing from the label?
icono|icono-de-cristo-pantocrator|¿Cómo organiza el encuentro con el espectador una mirada frontal?|How does a frontal gaze shape the encounter with the viewer?
industria|moda-masculina-workwear|¿Qué detalles de una prenda describen un trabajo sin mostrar la fábrica?|Which details of a garment describe a job without showing the factory?
interactividad|realidad-virtual|¿Qué cambia en el espacio representado cuando el espectador mueve la cabeza?|What changes in the represented space when the viewer turns their head?
interactividad|instalacion|Distingue lo que cambia al caminar de lo que responde a una acción del visitante.|Distinguish what changes as you walk from what responds to an action by the visitor.
joyeria|ornamento|¿Cómo se relacionan el peso de una pieza y el movimiento del cuerpo que la lleva?|How do the weight of a piece and the movement of the wearer relate?
lagos|moda-masculina-lanki|¿Qué imagen de una ciudad puede sugerir el nombre de una firma y qué podemos comprobar en la prenda?|What image of a city might a label’s name suggest and what can we verify in the garment?
linea|andy-goldsworthy-wood-line|Intenta seguir el trazo sin mirar el suelo. ¿En qué momento se convierte en camino?|Try following the line without looking at the ground. When does it become a path?
mercado-del-arte|propiedad|Si una obra cambia de manos, ¿qué ocurre con el derecho a verla?|If a work changes hands, what happens to the right to see it?
propiedad|museo|¿Cómo averiguarías si la obra expuesta pertenece al museo o está allí en préstamo?|How would you find out whether the work on display belongs to the museum or is on loan?
moda|moda-masculina-atlas|Elige una prenda de trabajo. ¿Qué cambia en su significado al llevarla en otra ocasión?|Choose a work garment. How does its meaning change when worn on a different occasion?
monstruo|minos-en-dante|¿Qué función desempeña la cola en la manera de juzgar a quienes llegan?|What part does the tail play in judging new arrivals?
moscu|constructivismo|¿Cómo imaginarías una ciudad a partir de las diagonales de un cartel?|How would you picture a city from the diagonals of a poster?
museologia|museo-del-prado|Imagina dos salas con las mismas obras en distinto orden. ¿Qué relato propone cada montaje?|Imagine two rooms with the same works in different orders. What story does each arrangement suggest?
musica|sonido|¿Cuándo empieza a escucharse como música el ruido de una sala?|When does the noise of a room begin to sound like music?
sonido|_wave002-02ab0af431ef65b2|¿Dónde pondrías el límite entre lo que se interpreta y lo que suena alrededor?|Where would you draw the line between a performance and its surrounding sounds?
_wave002-02ab0af431ef65b2|performance|Si escuchas al público además de a los intérpretes, ¿quién participa en la obra?|If you listen to the audience as well as the performers, who takes part in the work?
nacion|pueblo|¿A quién incluye una imagen que pretende hablar en nombre de todos?|Whom does an image claiming to speak for everyone include?
pueblo|libertad-guiando-al-pueblo|Compara los sombreros, la ropa y los gestos. ¿Cómo se construye una multitud a partir de diferencias?|Compare hats, clothing and gestures. How do differences make up a crowd?
nancy-spero|cuerpo-politico|¿Cómo cambia la lectura de un cuerpo cuando se repite a lo largo de una superficie?|How does the reading of a body change when it recurs across a surface?
paisaje-rural|cazadores-en-la-nieve|Sigue a los cazadores desde el primer plano. ¿Qué trabajos distingues a lo lejos?|Follow the hunters from the foreground. What kinds of work can you make out in the distance?
paisaje-urbano|calle-de-berlin|¿Dónde queda espacio para caminar entre las figuras y los edificios?|Where is there space to walk between the figures and the buildings?
perspectiva-aerea|cazadores-en-la-nieve|Compara los contornos de los árboles cercanos con los del fondo. ¿Cómo se hace visible la distancia?|Compare the outlines of the near and distant trees. How is distance made visible?
planta|villa-savoye|Intenta reconstruir desde arriba el recorrido que harías al entrar en la casa.|Try to draw from above the path you would take on entering the house.
poesia|dante-alighieri|¿Qué movimiento de la voz conservarías si tuvieras que convertir un verso en una imagen?|What movement of the voice would you keep if you had to turn a line of verse into an image?
posmodernidad|modernidad|¿Cómo cambia una forma cuando aparece como cita de otra época?|How does a form change when it appears as a quotation from another period?
prehistoria|cueva-de-lascaux|Imagina que la luz se desplaza sobre la pared. ¿Cómo interviene el relieve en el movimiento de los animales?|Imagine light moving across the wall. How does its relief affect the movement of the animals?
profano|sagrado|¿Qué cambia en la lectura de una imagen al trasladarla de un altar a una sala de exposición?|How does the reading of an image change when it moves from an altar to a gallery?
sagrado|extasis-de-santa-teresa|Sigue la dirección de la luz. ¿Cómo conduce la mirada hacia una experiencia interior?|Trace the direction of the light. How does it guide the eye towards an inner experience?
proporcion|moda-masculina-silhouette|Compara el ancho de los hombros y la longitud de las piernas. ¿Qué medida parece gobernar el conjunto?|Compare shoulder width with leg length. Which measurement seems to govern the whole?
queer|moda-masculina-gender|¿Qué normas sobre quién puede vestir una prenda quedan en duda al cambiar de cuerpo?|Which rules about who can wear a garment come into question when the wearer changes?
red|archivo|¿Qué personas aparecerían si ordenaras los documentos por sus destinatarios en lugar de por fecha?|Who would come into view if you arranged documents by recipient instead of date?
repatriacion|restitucion|¿Coinciden siempre devolver un objeto a un territorio y devolverlo a sus propietarios?|Is returning an object to a territory always the same as returning it to its owners?
restitucion|bronces-de-benin|¿Qué recorrido documental exigirías para decidir a quién debe volver una pieza?|What documentary trail would you require to decide to whom an object should be returned?
ruina|partenon|Mira los huecos entre columnas. ¿Cuáles responden al diseño y cuáles a una pérdida?|Look at the gaps between columns. Which belong to the design and which result from loss?
sao-paulo|modernismo-brasileno|¿Qué formas de vida urbana buscarías en una imagen de la modernidad brasileña?|What forms of city life would you look for in an image of Brazilian modernity?
secularizacion|pintura-religiosa|¿Qué nuevas preguntas surgen cuando una imagen devocional se contempla por su composición?|What new questions arise when a devotional image is viewed for its composition?
sfumato|mona-lisa|Busca el punto donde termina la comisura de los labios. ¿Puedes señalar una línea precisa?|Find the end of the corner of the mouth. Can you point to a precise line?
simetria|panteon-de-roma|Traza un eje desde el acceso al centro. ¿Qué elementos se corresponden a ambos lados?|Draw an axis from the entrance to the centre. Which elements correspond on either side?
sombra|fruto-vivas-arbol-para-vivir-lecheria|Elige una terraza. ¿Cómo se desplazaría la sombra sobre ella a lo largo del día?|Choose a terrace. How might the shadow move across it over the course of a day?
sostenibilidad-urbana|fruto-vivas-arbol-para-vivir-lecheria|¿Qué datos necesitarías para saber si la vegetación mejora el confort de las viviendas?|What data would you need to tell whether planting improves comfort in the homes?
taller|margiela-artisanal|Busca una unión entre materiales. ¿Qué secuencia de operaciones pudo producirla?|Find a join between materials. What sequence of operations might have produced it?
teatro|extasis-de-santa-teresa|Si el grupo fuese una escena teatral, ¿dónde se sentaría el público?|If the group were a stage scene, where would the audience sit?
tecnicas-de-reproduccion|dore-infierno-1861|Mira las líneas más finas. ¿Qué debería conservar una nueva impresión de la imagen?|Look at the finest lines. What should a new impression of the image preserve?
tenebrismo|claroscuro|¿En qué momento la oscuridad deja de modelar el volumen y empieza a ocultar la escena?|When does darkness stop shaping volume and start concealing the scene?
testimonio|como-mirar-la-guerra-en-el-arte|¿Qué puede atestiguar una imagen por sí sola y qué necesita el relato de un testigo?|What can an image attest to on its own and what requires a witness’s account?
textil|margiela-doll-sweater|Sigue una hilera de puntos. ¿Cómo cambia la percepción del tejido al ampliarlo?|Follow a row of stitches. How does enlarging the fabric change the way you see it?
textura|margiela-bianchetto|¿Dónde podrías distinguir el material bajo una capa de pintura?|Where might you recognise the material beneath a coat of paint?
tierra|andy-goldsworthy-earth-wall|¿Qué partes del muro parecen terreno y cuáles parecen construcción?|Which parts of the wall look like ground and which like construction?
tokio|lluvia-repentina-sobre-el-puente-ohashi|Mira el puente bajo la lluvia. ¿Qué elementos te servirían para buscar el lugar en un plano actual?|Look at the bridge in the rain. Which features would help you find the place on a present-day map?
trabajador|moda-masculina-workwear|Busca el desgaste que esperas encontrar en una prenda de trabajo. ¿Qué gesto lo produciría?|Look for the wear you would expect on a work garment. Which gesture would cause it?
traduccion|rauschenberg-dante-dibujos|¿Qué exige pasar de un verso a una imagen que no exige pasar de una lengua a otra?|What does moving from verse to image require that moving between languages does not?
trauma|guernica|¿Qué puede expresar la fragmentación de los cuerpos sin reconstruir el suceso paso a paso?|What can fragmented bodies express without reconstructing the event step by step?
turismo-cultural|museo-del-prado|¿Qué obra dejas de ver cuando eliges la ruta más corta entre las más conocidas?|Which work do you miss when you take the shortest route between the best-known ones?
vanguardia|vanguardias-modernas-para-empezar|¿Qué convención tiene que reconocer primero el espectador para apreciar una ruptura?|Which convention does a viewer need to recognise before noticing a break with it?
vanguardias-modernas-para-empezar|las-senoritas-de-avignon|Compara los distintos puntos de vista de los rostros. ¿Dónde situarías a quien mira?|Compare the viewpoints of the faces. Where would you place the viewer?
venecia|canaletto-gran-canal|¿Cómo cambia la perspectiva de una ciudad cuando la calle es un canal?|How does the perspective of a city change when the street is a canal?
video|cine|Si entras a mitad de una proyección en bucle, ¿dónde empieza la obra?|If you arrive halfway through a looped screening, where does the work begin?
viena|gustav-klimt|¿Qué detalles de un retrato buscarías para investigar la vida social de Viena?|Which details of a portrait would you use to investigate social life in Vienna?
weimar|bauhaus|¿Qué espacios de una ciudad necesita una escuela para ensayar nuevas maneras de vivir?|Which urban spaces does a school need to try out new ways of living?
zurich|dadaismo|¿Qué cambia si imaginas una velada de vanguardia en una sala pequeña en lugar de un museo?|What changes if you imagine an avant-garde evening in a small room instead of a museum?
_wave002-2534f70b1aff5898|_wave002-c9738c77caaa7eef|¿Cómo se expone el trabajo colectivo de una escuela una vez cerradas sus aulas?|How can a school’s collective work be exhibited once its classrooms have closed?
_wave002-2534f70b1aff5898|escuela|¿Qué testimonios conservarías para contar cómo se aprendía en un taller experimental?|What accounts would you keep to tell the story of learning in an experimental workshop?
_wave002-2bb9a92d7a020f5b|_wave002-9e02455aa003ca73|¿Qué relato se construye al reunir textos y obras bajo una misma cronología?|What story emerges when texts and works are brought together in a single chronology?
_wave002-9e02455aa003ca73|arte-conceptual|¿Cómo registrarías una obra que consiste en una instrucción?|How would you catalogue a work consisting of an instruction?
_wave002-397bedf198c65b9d|mural|¿Quién elige los recuerdos que ocuparán una pared compartida?|Who chooses the memories that will occupy a shared wall?
_wave002-499508459a2cf989|dibujo|¿Qué cambia en la búsqueda de una voz propia al pasar del pincel al lápiz?|What changes in the search for a personal voice when moving from brush to pencil?
_wave002-807694c624b3ebf6|arte-conceptual|¿Cómo se cuenta la historia de una idea a través de los documentos que deja?|How can the history of an idea be told through the documents it leaves behind?
_wave002-87a4c47fed1aba8f|libertad-guiando-al-pueblo|¿Qué diferencia hay entre reconstruir una jornada de julio y representar una revolución?|How does reconstructing a day in July differ from representing a revolution?
_wave002-88e68a350ae62f81|fotografia|¿Qué cambia cuando una fotografía pasa de documento de una acción a pieza expuesta?|What changes when a photograph moves from documenting an action to being on display?
_wave002-fa8862ede5a584e2|tiempo|¿Qué duración tiene que experimentar el visitante para percibir que algo ha cambiado?|How long must a visitor stay to notice that something has changed?
estudio-papa-inocencio-x|retrato|¿Cómo se reconoce una figura de autoridad cuando el rostro parece deshacerse?|How do we recognise a figure of authority when the face seems to dissolve?
graffiti|espacio-publico|Piensa en una inscripción callejera. ¿Qué cambia en su lectura si se traslada el muro a un museo?|Think of a street inscription. How would you read it if the wall were moved into a museum?
\.

CREATE TEMP TABLE selected ON COMMIT DROP AS
SELECT 'reading-20261216-'||md5(i.origin||':'||i.destination) as id,
  a.id AS a, b.id AS b,t.id AS kind, i.es,i.en
FROM itineraries i
JOIN "Entity" a ON a.slug=i.origin AND a.status='PUBLISHED'
JOIN "Entity" b ON b.slug=i.destination AND b.status='PUBLISHED'
JOIN "RelationType" t ON t.key='CURATED_WITH' AND t."isActive" AND NOT t.directed;

DO $$
BEGIN
 IF (SELECT count(*) FROM selected)<>(SELECT count(*) FROM itineraries) THEN
   RAISE EXCEPTION 'Missing public endpoint or relation type';
 END IF;
 IF EXISTS(SELECT 1 FROM selected s JOIN "Relation" r
   ON (r."fromId",r."toId") IN ((s.a,s.b),(s.b,s.a)) AND r."relationTypeId"=s.kind
   WHERE r.id<>s.id OR r.justification IS DISTINCT FROM s.es OR r.status<>'PUBLISHED') THEN
   RAISE EXCEPTION 'Existing comparison changed or already under review';
 END IF;
END $$;

WITH inserted AS (
  INSERT INTO "Relation" (id,"fromId","toId","relationTypeId",justification,status,"updatedAt")
  SELECT id,a,b,kind,es,'PUBLISHED',now() FROM selected
  ON CONFLICT (id) DO NOTHING RETURNING id
)
INSERT INTO "RelationTranslation" (id,"relationId",locale,justification,"updatedAt")
SELECT s.id||'-'||x.locale,s.id,x.locale,x.prose,now()
FROM selected s JOIN inserted USING(id)
CROSS JOIN LATERAL (VALUES ('es',s.es),('en',s.en)) x(locale,prose);

-- Related publications are a separate editorial selection by the same owner.
WITH paths(a,b) AS (VALUES
 ('dt26-research-dante-madrid','ag26-research-andy-goldsworthy'),
 ('ag26-research-andy-goldsworthy','fv26-research-fruto-vivas'),
 ('mw26-research-moda-masculina','mm26-research-maison-margiela')
)
INSERT INTO "ResearchProjectRelation" ("projectId","relatedProjectId")
SELECT x.origin,x.destination FROM paths
JOIN "ResearchProject" a ON paths.a=a.id AND a.status='PUBLISHED'
JOIN "ResearchProject" b ON paths.b=b.id AND b.status='PUBLISHED' AND a."ownerId"=b."ownerId"
CROSS JOIN LATERAL (VALUES (a.id,b.id),(b.id,a.id)) x(origin,destination)
ON CONFLICT DO NOTHING;

SELECT count(*) AS comparisons, count(es.id) AS spanish, count(en.id) AS english
FROM selected s JOIN "Relation" r ON r.id=s.id
LEFT JOIN "RelationTranslation" es ON es."relationId"=s.id AND es.locale='es' AND es.justification=s.es
LEFT JOIN "RelationTranslation" en ON en."relationId"=s.id AND en.locale='en' AND en.justification=s.en;
\if :apply
  COMMIT;
\else
  ROLLBACK;
\endif
