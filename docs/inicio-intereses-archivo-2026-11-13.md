# Inicio: selección de Archivo y afinidad personal

Se implementa el acuerdo del usuario: Archivo conserva sus tarjetas navegables y define los tipos que aparecen en Inicio. Una instalación nueva empieza con todos los tipos activos. Inicio ordena ese conjunto por afinidad y descubrimiento, conservando acceso a todas sus entidades. Selección vacía y ausencia de configuración son estados distintos; existe una acción para restablecer todos.

La causa de la ausencia de personalización era que Inicio utilizaba exclusivamente el catálogo mezclado y el buscador no enviaba `recordInterest`. La selección de categorías tenía un almacenamiento local exclusivo de Archivo. Ahora Archivo e Inicio comparten un servicio de selección, el catálogo aplica varios tipos como restricción real y su orden se personaliza en servidor cuando hay sesión autenticada.

Se reutilizan el buscador público, favoritos, relaciones publicadas, etiquetas activas, orden por semilla y componentes existentes. Las búsquedas se deduplican por diez minutos y las visitas por entidad/cuenta/día, con una ventana de 90 días. Las visitas requieren ocho segundos continuos en una ficha visible, tienen menos peso que las búsquedas y se cancelan al navegar u ocultar la pestaña. Los favoritos son la señal más fuerte. Se mezcla hasta cuatro posiciones por afinidad y una por descubrimiento; nunca se añaden tipos fuera de la selección ni se eliminan del recorrido las entidades menos afines.

Las afinidades se congelan por cuenta, semilla e idioma durante una visita, mediante una caché limitada a 128 selecciones / 30 minutos. La paginación opera sobre el orden completo antes de recortar cada página. Las respuestas no incluyen historiales o favoritos privados y se marcan `no-store`. Las visitas no autenticadas se rechazan y las referencias no públicas se ignoran.

La migración aditiva `20261113120000_discovery_visits` se aplicó solamente a desarrollo después de una copia de seguridad local de PostgreSQL. No se reiniciaron datos ni se usó `db push`. Las fechas y datos editoriales existentes se conservan. La selección de Archivo sigue guardándose por navegador, sin sincronización entre dispositivos; el historial personalizado pertenece a la cuenta.

Verificación:

- 56 pruebas backend y 53 frontend satisfactorias, cubriendo mezcla, estabilidad, alcance, aislamiento por cuenta, señales débiles, deduplicación, selección vacía, restauración y tipos personalizados.
- Compilación backend completa y compilación frontend de producción con validación de traducciones satisfactorias. El aviso de 116 bytes sobre el presupuesto de estilos de AppChrome ya existía; su archivo no se modificó.
- API local con cuenta temporal: 301 entidades de Fashion Pieces y Conceptos recorridas en seis páginas, sin repeticiones ni tipos ajenos; primera entidad favorita comprobada, orden repetible, visitas anónimas rechazadas y tipos inválidos rechazados.
- Navegador a 1440 y 390 px: 13 tipos inicialmente activos; selección de Fashion Pieces respetada, entrada al catálogo desde su tarjeta, recuperación desde selección vacía y restablecimiento de todos. Búsqueda enviada con señal y visita registrada tras la espera visible, sin errores de ejecución de Angular.
- PostgreSQL confirmó exactamente dos búsquedas y dos visitas tras repetir acciones, verificando deduplicación. La cuenta temporal, sus favoritos y señales se eliminaron al terminar, junto con los archivos temporales de credenciales.

Disponible para revisión en `http://localhost:4300`. Producción permanece en la versión anterior; no se ha desplegado esta implementación ni aplicado allí su migración. Antes de desplegar debe conservarse una instantánea conjunta de PostgreSQL y uploads y utilizar el procedimiento oficial `infra/scripts/prod.sh`.

Los pesos iniciales son reglas explícitas, no una medida validada de satisfacción. El siguiente paso es probar afinidad y variedad con uso real y ajustar esos pesos sin cambiar la selección explícita de tipos.

### Ajuste local del shuffle tras uso real (13 de noviembre)

El orden por afinidad usa muestreo ponderado determinista por semilla: una nueva semilla cambia también las posiciones con afinidad, conservando estabilidad al paginar. Los favoritos transmiten su peso a relaciones y etiquetas, pero no reciben prioridad directa por estar guardados; siguen accesibles en el catálogo completo. Se conservan las posiciones de exploración y el equilibrio de tipos para cuentas sin señales. No se garantiza que dos shuffles consecutivos nunca coincidan. Diez pruebas específicas pasan, incluida variedad en treinta semillas, cobertura y aislamiento. Este ajuste aún no está desplegado. La selección de Archivo sigue siendo local al navegador; no se ha cambiado su vínculo con Inicio.
