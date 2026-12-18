# Andy Goldsworthy — recorrido editorial, 13 de noviembre de 2026

## Alcance y estrategia

Continuar el encargo del usuario con la densidad y el carácter visual del recorrido de Fruto Vivas: investigación pública, artículo de entrada ES/EN y entidades nuevas exclusivamente de obras. Reutilizar las entradas existentes Land Art y Sostenibilidad. No se crea una ficha biográfica ni se modifica la aplicación.

## Contenido

- Investigación `ag26-research-andy-goldsworthy`: 14 capítulos, unas 4.800 palabras originales, 28 preguntas y 21 imágenes dentro de la lectura.
- Artículo `andy-goldsworthy-materia-tiempo-paisaje`: unas 1.000 palabras por idioma y 11 imágenes dentro de cada versión.
- 16 obras: Balanced river stones, Ice arch, Horse chestnut leaves, Storm King Wall, Spire, Wood Line, Tree Fall, Earth Wall, Roof, Stone Sea, Garden of Stones, Three Cairns, Hanging Trees, Outclosure, Clay Houses y Boulder Field.
- 20 fotografías documentales con procedencia, crédito y huella digital; todas las entidades tienen imagen principal. Clay Houses incluye exterior y tres interiores.
- 64 conexiones bilingües; 19 nodos en la investigación contando el artículo y los dos conceptos reutilizados.
- 28 referencias, de ellas tres bibliográficas pendientes de lectura completa y expresamente separadas de la evidencia consultada.

## Implementación y archivos

Paquete reproducible, mapas bilingües de afirmaciones, notas de discrepancias, fuentes y fotografías: `artifacts/goldsworthy-20261113/`. Importador transaccional e idempotente; rechaza sobrescribir contenido editorial existente. Las revisiones publicadas se crean de forma explícita, separadas del borrador. Evidencias e hipótesis de trabajo permanecen privadas y no se presentan como certificación experta.

No hay cambios de esquema, dependencias, frontend ni backend. Se utiliza el modelo editorial, lector público, grafo e indexador de imágenes existentes.

## Criterio documental

Las obras efímeras se identifican mediante los registros de Glasgow; se distingue la fecha de ejecución de la de fotografía. Garden of Stones de Nueva York no se confunde con Cornell. La discrepancia 2003/2004 en la documentación preparatoria de Roof se conserva como conflicto y se excluye del relato cronológico. Boulder Field se fecha por la finalización declarada en diciembre de 2025, no por el directorio de publicación de su imagen. Tree Fall no promete acceso presencial: la ficha institucional consultada indica cierre temporal.

La sostenibilidad se trata mediante decisiones documentadas de procedencia, recuperación, transformación, gestión del lugar y cuidado. No se atribuyen mediciones de carbono, biodiversidad ni restauración ecológica. Los derechos de las fotografías y créditos se conservan; no se declaran licencias abiertas inexistentes.

## Verificación local

Importación de prueba, aplicación y repetición sin cambios satisfactorias. API: 17 entidades nuevas, 34 traducciones exactas, 14 capítulos, 64 conexiones, 28 fuentes y 20 archivos de imagen con SHA-256 correcto. Navegador: 34 vistas ES/EN, 14 capítulos ilustrados, 19 tarjetas de conexiones y 28 fuentes. Lectura móvil a 390 × 844 sin desbordamiento horizontal. Búsqueda visual con la fotografía de Wood Line devuelve su obra; consulta temporal eliminada al terminar.

## Publicación y recuperación

Publicado y verificado en producción; se conserva la versión de aplicación `314bbde89085` porque el cambio es exclusivamente de contenido. Copia coordinada de PostgreSQL y uploads, con escrituras detenidas: el archivo de imágenes se transmite directamente a la copia local para evitar duplicar 1,3 GB en el disco del servidor, que tiene unos 2,6 GB disponibles. Las copias quedan en `backups/goldsworthy-20261113/production/`; no se elimina ninguna copia previa.

## Límites y siguiente paso

Cobertura bilingüe y publicación no equivalen a revisión experta externa. No se han leído íntegramente los libros de la bibliografía ni se declara una evaluación ambiental de las obras. El recorrido permite continuar desde las conexiones de cada obra sin añadir entidades biográficas no solicitadas.

Producción: API y navegador verifican las mismas 34 vistas bilingües, 14 capítulos ilustrados, 19 conexiones visibles, 28 fuentes y ausencia de desbordamiento móvil. Los 20 archivos se verificaron por SHA-256 y se indexaron con el servicio existente. Una búsqueda con Wood Line devuelve su obra; se eliminó la consulta temporal. La búsqueda textual encuentra investigación y artículo. Se comprobó que la respuesta pública de una obra indexada no expone vectores ni campos privados. Healthcheck y pruebas públicas de `infra/scripts/prod.sh` satisfactorios. Copia local de base de datos y uploads íntegra y comprobada. El primer intento de volver a arrancar el backend tras la copia encontró una dependencia temporal ausente; se recuperó inmediatamente con el mismo compose sin dependencias y se repitieron las comprobaciones de salud. El procedimiento conservado ya usa ese arranque.

El disco del servidor sigue al 98 % (2,6 GB libres); no se han eliminado datos, imágenes, volúmenes ni copias previas. Conviene atender capacidad y retención en una tarea separada.
