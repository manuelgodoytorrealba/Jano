# 05 — Publication

## Propósito

Publication es la identidad duradera de una obra editorial derivada de un único Research de origen. Publication Version es una composición concreta y preservable de esa obra. Editorial Edition es una expresión editorial propia de una versión concreta.

## Relaciones

```mermaid
flowchart LR
  R[Research] -->|derivación explícita| P[Publication]
  P --> PV[Publication Version]
  PV --> EE[Editorial Edition]
```

## Invariantes

- Una Publication tiene exactamente un Research de origen inmutable.
- Una investigación puede originar varias Publications.
- Publication nunca es una vista viva de Research.
- No existe sincronización automática o bidireccional.
- Una versión publicada es inmutable.
- Una Edition se inicializa con referencia a una Publication Version y posee después texto, decisiones, estado y versionado propios.

## Derivación e incorporación

Crear Publication produce una derivación editorial selectiva: procedencia conocida, selección de contenido y composición editorial autónoma. Puede importarse explícitamente una `DraftRevision` o fragmento identificable de ella para inicializar contenido de una versión; desde entonces es contenido propio de Publication. El contrato de Draft vive en [Drafts de Research](./11-research-drafts.md).

Research puede alimentar de nuevo una versión no publicada mediante incorporaciones editoriales manuales, selectivas y trazables. Nunca altera una versión publicada ni devuelve cambios a Research.

## Versiones frente a nueva obra

| Cambio                                                               | Resultado                 |
| -------------------------------------------------------------------- | ------------------------- |
| Revisión, ampliación o nueva evidencia para la misma obra            | Nueva Publication Version |
| Cambio de tesis, finalidad, formato, audiencia o identidad editorial | Nueva Publication         |

## Ownership

Publication posee identidad de obra, estructura pública, composición, versiones y Review editorial. Research conserva Outline, notas, dossier, Draft investigador y Review investigador. Biblioteca conserva los materiales; Publication posee únicamente su selección, placement y presentación editorial.

## Favoritos y colecciones de lectura pública

Las investigaciones publicadas pueden guardarse como favoritos y asociarse a colecciones personales mediante referencias al `ResearchProject` publicado. Estas referencias no promueven entidades al Knowledge Core, no copian el corpus y no conceden acceso al Research privado. Las lecturas personales sólo muestran publicaciones que siguen publicadas; las colecciones conservan su propiedad por usuario y su grafo continúa derivándose exclusivamente de entidades canónicas.

## Decisión de implementación del lector, 16 de diciembre de 2026

La ruta histórica conserva el identificador de Research como identidad de su primera obra. Cada publicación explícita crea una fila nueva en `PublicationVersion` en la misma transacción. La primera migración conserva lo ya publicado. Una edición comprende cabecera, índice, texto de revisiones identificadas, bibliografía y selección de entidades y vínculos revisados. Nunca incorpora notas, contenido de trabajo ni propuestas pendientes. La lectura, los guardados y las colecciones toman la última versión de la obra mientras siga publicada. Retirar la obra conserva sus versiones y oculta su lectura. La eliminación definitiva del proyecto conserva el comportamiento anterior de borrado en cascada.

Las fichas canónicas, su disponibilidad, imágenes, conexiones públicas y recomendaciones entre obras son navegación contextual. Se resuelven al leer y sólo si sus destinos siguen siendo públicos. Los recorridos comparativos editoriales son invitaciones de lectura entre fichas públicas, independientes de las afirmaciones del grafo canónico y de cualquier enlace comercial.

## Prueba de acceso individual y mensual

Toda investigación actual o futura está sujeta al [control de acceso comercial](./18-commerce.md). La ficha pública contiene portada, título y resumen. El acceso a los capítulos, el índice, el grafo editorial y las fuentes requiere compra de la edición o una suscripción vigente. Un guardado, una colección o una cuenta gratuita no conceden el derecho de lectura.

El simulador solo funciona en desarrollo con `JANO_TEST_CHECKOUT=true` y sin Stripe. Su catálogo de prueba se limita a Dante y el Atlas. No abre otras investigaciones. Una compra de prueba identifica usuario y versión. La suscripción de prueba dura un mes y no se renueva. Al finalizarla se recuperan las versiones compradas. Las acciones de prueba no crean transacciones reales ni cambios de plan en User.

### Cómo reproducir la prueba local

El simulador está desactivado por defecto. Solo puede habilitarse localmente sin Stripe. Los derechos de compra de Stripe se rigen por [Comercio y ediciones](./18-commerce.md), con proyección separada por entorno. La vista previa se aplica con independencia de que la venta esté abierta.

En la ruta directa de Dante o del Atlas, inicia sesión en **Acceso de prueba**. Comprueba que la ficha llega sin índice ni capítulos. Compra una edición y recarga. Suscríbete desde la segunda obra y termina la suscripción. La primera vuelve a su versión adquirida y la segunda recupera la ficha. Los precios se fijan en el servidor. Un reintento de la misma compra no la duplica.

Los recorridos comparativos se mantienen en `backend/api/prisma/editorial/recorridos-20261216.sql`. Su ejecución por defecto ensaya los cambios y revierte la transacción. Es un cambio de catálogo separado de las migraciones, sin aprobación de propuestas privadas ni certificación de ensayos.

Las recomendaciones comerciales son opcionales. `JANO_AFFILIATES` sigue el ejemplo de `.env.example`. Cada slug requiere una URL HTTPS de seguimiento aprobada por el comercio y un texto que justifique su utilidad en cada idioma. Si falta el texto de un idioma no aparece ninguna oferta en él. La etiqueta de afiliación se añade junto al enlace. Evita incluir cualquier secreto en la URL o el texto públicos.
