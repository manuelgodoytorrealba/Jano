# Christian Louboutin — carga local y publicación

18 de octubre de 2026. Publicación de contenido autorizada por el usuario.

## Estrategia

Una entrada de marca conectada al diseñador, modelos, colecciones, personas, lugares, exposiciones y conceptos. Se conservaron los identificadores y rutas existentes de la colaboración Margiela. Los conceptos se presentan como lecturas editoriales; se distingue una imagen contextual de una imagen del objeto o acontecimiento descrito.

## Archivos y datos

- Dossier: `docs/christian-louboutin-investigacion-2026-10-18.md`.
- Paquete operativo conservado en `artifacts/louboutin-20261018/`: fuentes, fotografías, hoja de contacto, manifest bilingüe, generador, importador e informes.
- Paquete de servidor: `/srv/apps/jano-content/louboutin-20261018/`.
- Archivos de imagen servidos desde `/uploads/louboutin-20261018/`.
- No se cambió código de aplicación ni esquema de base de datos. Se conservó la release de aplicación `6340e067`.

## Implementación

| Entorno                                    | Nuevas fichas | Fichas ampliadas | Fichas conservadas del paquete | Relaciones nuevas | Relaciones existentes reutilizadas |
| ------------------------------------------ | ------------: | ---------------: | -----------------------------: | ----------------: | ---------------------------------: |
| Local, `infra-db-1/jano`                   |            33 |                0 |                              1 |                48 |                                  0 |
| Producción, `infra-db-1/jano` del servidor |            31 |                1 |                              2 |                46 |                                  2 |

El paquete contiene 34 fichas con textos ES/EN y 28 archivos de imagen. Toda ficha nueva tiene imagen HERO, CARD y THUMBNAIL; varias incorporan imágenes GALLERY. Las fichas conservadas mantienen sus imágenes previas.

Se amplió `christian-louboutin-artisanal-2024` como perfil general de Christian Louboutin sin cambiar su ruta. Se conservaron en producción `maison-margiela-artisanal-2024` y `margiela-tabi-louboutin-2024`. John Galliano se reutilizó como nodo existente.

Los datos se aplicaron en transacciones serializables, con comprobaciones de tipos, propiedad de identificadores, traducciones, enlaces, fuentes y checksums de imágenes servidas. Una repetición de prueba no crea nuevas entidades ni relaciones. Las fuentes y citas se añadieron al catálogo público; no se modificó Research privado.

## Verificación

- Autoevaluación del importador: manifest, textos bilingües, Rich Text sin autoenlaces, destinos de relaciones y sumas de imágenes: PASS.
- Importación de prueba local y de producción con ROLLBACK: PASS.
- Repetición después de cada importación: cero entidades nuevas y cero relaciones nuevas.
- Navegador local: 34 rutas × 2 idiomas; 68 comprobaciones; cambio ES/EN: PASS.
- Navegador público: 34 rutas × 2 idiomas; 68 comprobaciones; cambio ES/EN: PASS.
- Muestra visual de diez fichas: marca, diseñador, Pensées, Pigalle, Kate, So Kate, Iriza, Hot Chick, Follies Strass y Louis: revisada.
- PostgreSQL de producción: 31 nuevas entidades con HERO y 46 relaciones nuevas, confirmado directamente.
- `infra/scripts/prod.sh preflight` y `healthcheck`, incluidos smoke tests públicos: PASS.
- Búsqueda pública «louboutin»: devuelve la marca, piezas, personas y conceptos del paquete junto con referencias previas de Margiela.

Los resultados de navegador están en `local-browser.json` y `production-browser.json` dentro del paquete. Estas comprobaciones técnicas no equivalen a una certificación del antiguo Batch 007 de recuperación editorial. Se trata de una carga nueva solicitada por el usuario y basada en fuentes públicas específicas.

## Recuperación

- Copia local previa: `backups/louboutin-20261018-local/`.
- Copia coordinada de producción, creada con `infra/scripts/prod.sh backup`: `/srv/apps/jano/.deploy/backups/20261018T115841Z-6340e067/`.
- Copia fuera del servidor: `backups/louboutin-20261018-production/`; checksums de PostgreSQL y uploads verificados.
- Los informes `production-apply.json` y `production-repeat-check.json` conservan el estado previo de las fichas actualizadas.

El backend se detuvo durante la copia coordinada. El arranque con `compose start` encontró una dependencia de permisos ausente; se recuperó con `compose up -d --no-deps backend` usando la misma imagen, y los healthchecks públicos pasaron antes de importar. No hubo migraciones ni reemplazo de volúmenes.

## Límites editoriales y visuales

Las fotografías mantienen sus fuentes, créditos conocidos y avisos de derechos; no se declaran licencias abiertas que no estén acreditadas. Las imágenes contextuales de Fetish, Charles Jourdan y los conceptos están identificadas como tales. La imagen de La Pigalle corresponde a la versión actual, no a un ejemplar de 2004. La divergencia 1992/1993 sobre la suela roja se conserva con atribución a las fuentes.

Entrada de exploración: https://jano.manuelgodoy.eu/entity/christian-louboutin-maison
