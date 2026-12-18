# Fruto Vivas y Andy Goldsworthy: entradas personales

## Problema y alcance

Los recorridos previos incluían obras, artículos e investigaciones pero carecían de las entidades personales de sus autores. El usuario solicita expresamente corregir esta ausencia para tener una entrada por el nombre y el retrato. Se crean dos entidades canónicas ARTIST / PERSON con los slugs `fruto-vivas` y `andy-goldsworthy`, según los tipos existentes. No se modifica el buscador: su puntuación existente prioriza correctamente la coincidencia exacta cuando la entidad existe.

## Contenido e implementación

Dos retratos documentales, resumen y ensayo ES/EN, fechas biográficas en ArtistDetails y detalles localizados. Fruto Vivas: 1928–2022; Andy Goldsworthy: nacido en 1956. Se documentan formación, práctica y rutas visuales mediante casos ya publicados. Se conservan los equipos y colaboraciones en las atribuciones: en particular, la colaboración estructural de Eduardo Torroja en el Club Táchira.

Se añaden 30 relaciones CREATED_BY desde obras, dos HAS_SUBJECT desde los artículos y tres conexiones temáticas de lectura. Las relaciones se incorporan también a las investigaciones existentes junto a los dos nodos personales. No se reescriben capítulos, ensayos o resúmenes previos, ni se cambian sus revisiones. Los textos de las nuevas fichas enlazan obras, artículo e investigación. El contenido privado de trabajo no se utiliza como fuente pública; el mapa de afirmaciones parte de fuentes institucionales y páginas documentales consultadas.

Paquete reproducible: `artifacts/person-hubs-20261113/`. Incluye fuentes y sus hashes, fotografías con créditos y derechos conservados, mapa paralelo de afirmaciones ES/EN y un importador transaccional idempotente que rechaza sobrescrituras e identidades duplicadas. Se reutiliza el indexador de búsqueda visual y los componentes existentes. Sin cambios de código de aplicación, dependencias o esquema.

## Fuentes y límites

Biografía de Goldsworthy: Peggy Guggenheim Collection; retrato: Praemium Imperiale / Japan Art Association. Biografía de Vivas: Universidad Central de Venezuela y Ministerio del Poder Popular para la Cultura; retrato: Arquitectura Viva. Las atribuciones de obras conservan las fuentes consultadas de los paquetes anteriores. Las imágenes no se presentan como licencia abierta y no se inventa fotógrafo cuando la página no lo identifica. El intento de consultar MoMA recibió 403 y no se usa como soporte del nuevo contenido.

Las lecturas sobre sostenibilidad conservan su carácter crítico, sin atribuir mediciones ambientales ni una intención uniforme a toda la trayectoria. Los libros no leídos no se usan como evidencia. Publicación autorizada no equivale a revisión experta externa.

## Verificación y publicación

Local: prueba previa, aplicación y repetición del importador; API confirma cuatro versiones lingüísticas exactas, 30 atribuciones y las dos fichas primero al buscar los nombres completos en ES/EN. Navegador: ocho vistas combinando 1440/390 px y ES/EN, más las dos páginas de búsqueda; imágenes decodificables y sin desbordamiento horizontal. Se inspeccionan los retratos y el resultado principal.

Producción: incorporado mediante el compose oficial, servicio media-prepare, sin cambiar la versión de aplicación `314bbde89085`. Se conserva copia coordinada de PostgreSQL y uploads con escrituras detenidas. Para no duplicar una copia completa de 1,3 GB en un servidor con unos 2,6 GB libres, la instantánea de uploads combina el archivo completo local anterior con un incremento: 36 archivos cambiados. Se verificó que ambos reconstruyen exactamente los hashes de los 8.931 archivos de la instantánea actual. Base, incremento, manifiestos y volcado se conservan en `backups/goldsworthy-20261113/production/` y `backups/person-hubs-20261113/production/`; no se elimina ninguna copia anterior.

Producción verificada: las cuatro versiones ES/EN coinciden con el paquete, los 30 vínculos de autoría y las dos vinculaciones de investigación están presentes, y ambas entidades son el primer resultado al buscar el nombre completo en los dos idiomas. Navegador: ocho vistas ES/EN a 1440 y 390 px más dos páginas de búsqueda; retratos visibles, sin desbordamiento. Ambos retratos se indexaron para búsqueda visual. Healthcheck y pruebas públicas oficiales satisfactorios. Las investigaciones quedan con 17 nodos / 61 relaciones (Vivas) y 20 nodos / 83 relaciones (Goldsworthy).
