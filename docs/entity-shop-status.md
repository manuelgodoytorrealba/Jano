# Entity Shop: estado de implementación local

No desplegar ni activar en producción: quedan verificaciones obligatorias y la transición
heredada requiere revisión. Las migraciones `20261219120000_entity_shop` y
`20261219130000_entity_shop_offer_uniqueness` se aplicaron mediante `prisma migrate deploy`
solo al clon local `jano_shop_browser_test`; los datos de prueba
están limitados a ese clon. `jano_entity_shop_test` es otra base local de ensayo: su
historial completo se interrumpió en una migración editorial que exige datos canónicos;
la migración de Shop se aplicó allí directamente para probar las tablas.

## Diseño

`CommerceProvider`, `CommercialOffer` y `EntityCommercialOffer` están separados de las
relaciones canónicas. Una oferta puede vincularse a varias entidades y cada asociación
mantiene orden y estado. El proveedor debe estar habilitado y la entidad, oferta y
asociación publicadas; además la oferta no puede estar caducada. El backend valida de
nuevo las URLs públicas. El indicador `ENTITY_SHOP_ENABLED` es independiente de Stripe
y solo el literal `true` habilita lecturas públicas. Por defecto está apagado.

`GET /api/entity-shop/:slug` y el detalle público usan el mismo filtro. La administración
usa rutas bajo `/api/admin/commerce/entity-shop`: `providers` (GET, POST, PUT por id),
`offers` (GET con `q`, POST, PUT por id), `entities` (GET con `q`) y `associations`
(PUT; DELETE por entidad y oferta). Requieren autenticación y ADMIN.

El detalle no expone ya `AffiliateLink` ni `JANO_AFFILIATES`; los registros heredados y
su administración permanecen. `scripts/entity-shop-legacy.ts` es un ensayo de migración:
por defecto informa sin escribir, y `--apply` exige `NODE_ENV=development` y host local.
Agrupa por proveedor y URL, crea proveedor deshabilitado y oferta y asociación en
borrador. Conserva los originales. Las referencias sin entidad o URL válida se cuentan
como incidencias, no se migran. El resultado debe revisarse manualmente: categoriza como
`OTHER` y marca las asociaciones `LEGACY_REVIEW` sin inferir proveedor o categoría.

Para una comprobación previa no destructiva, en una copia aislada del destino y con su
configuración heredada disponible, ejecutar desde `backend/api`:

```sh
node -r ts-node/register scripts/entity-shop-legacy.ts
```

La salida incluye totales y una relación por slug y estado; los casos identificados
requieren revisión administrativa antes de producción. No se ha verificado el contenido
o configuración de producción.

## Funcionamiento local y límites

### Piloto con enlaces reales

El clon local `jano_shop_browser_test` permite probar dos fichas con la pestaña Tienda.

- `/entity/canon` ofrece [_El canon occidental_, de Harold Bloom](https://www.marcialpons.es/libros/el-canon-occidental/9788433966841/), en la edición española de Anagrama que vende Marcial Pons.
- `/entity/las-meninas` ofrece una [reproducción a la carta de Tienda Prado](https://tiendaprado.com/es/impresion-a-la-carta/1515-la-familia-de-felipe-iv-o-las-meninas-290121.html).
- `/entity/academia` sirve de control sin ofertas.

Para volver a cargar el piloto, apuntar `DATABASE_URL` al clon local ya migrado y
ejecutar desde `backend/api`:

```sh
NODE_ENV=development node -r ts-node/register scripts/entity-shop-pilot.ts
```

Iniciar la API conectada a ese clon con `ENTITY_SHOP_ENABLED=true`. La carga se ejecuta
en una transacción y conserva los registros preexistentes. Ambas ofertas enlazan
directamente al proveedor, donde se consulta el precio y la disponibilidad.

En `admin/commerce`, crear un proveedor, una oferta y una asociación; habilitar el
proveedor y publicar por separado la oferta y la asociación. El flag puede permanecer
apagado durante esta preparación. La prueba local usó dos entidades y el dominio
`example.test`; no se realizó ninguna compra. Para servir públicamente el contenido
habría que aplicar la migración revisada y configurar `ENTITY_SHOP_ENABLED=true` en el
entorno correspondiente, pero esta operación no está autorizada ni lista para producción.

Quedan pendientes, entre otros: pruebas completas de permisos y de migración heredada,
SSR/hidratación, locales y roles, validación de seguridad independiente, detección de duplicados entre proveedores o URLs distintas y paridad visual de la vista previa administrativa. Las imágenes solo se admiten bajo `/uploads/` en el origen HTTPS de `APP_PUBLIC_URL`;
falta verificar el flujo de carga y su publicación. No se debe considerar la funcionalidad
completa hasta resolver estos puntos.

## Estabilización local · 19 de diciembre de 2026

| Estado                | Requisito              | Evidencia y límite                                                                                                                                                                                                                                                                                                                                                                          |
| --------------------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| IMPLEMENTED, VERIFIED | Vista previa e idiomas | El componente `EntityShopOffersComponent` se usa para la tarjeta pública y para la vista previa administrativa sin enlaces navegables. Formularios, categorías, estados y errores nuevos tienen claves ES/EN. La prueba de presentación comprueba ambos idiomas y `rel=sponsored`.                                                                                                          |
| VERIFIED              | Permisos               | `test/entity-shop-access.e2e-spec.ts` ejecutó las guardas Nest y PostgreSQL del clon: anónimo 401 en administración; Free y Premium 403 en lectura administrativa y escrituras; ADMIN 200; JWT caducado 401. Lectura pública 200 para ambos planes. No hay un tercer rol administrativo en el esquema actual.                                                                               |
| VERIFIED              | Visibilidad            | `scripts/entity-shop-visibility-check.cjs` ejecutó doce aserciones con una transacción revertida: flag, entidad, proveedor, oferta, asociación, caducidad pasada y futura, URL insegura y enlace afiliado. El ensayo anterior probó despublicar una oferta compartida en dos entidades. Falta una prueba automatizada del instante exacto de caducidad y combinaciones exhaustivas.         |
| VERIFIED              | Navegación y SSR       | Chrome local recibió HTML SSR con Shop, cinco pestañas, volvió a Shop seleccionado tras visitar otra entidad, avanzó a cuatro pestañas y movió foco a Sources con End. No se registraron errores de hidratación en ese recorrido. En móvil de 390 px no hubo desbordamiento horizontal. No sustituye una auditoría con lector de pantalla ni una matriz de dispositivos.                    |
| VERIFIED              | Caché                  | `GET /api/entity-shop/:slug` y `GET /api/entities/:slug` responden `no-store`; el HTML SSR de `/entity/` responde `private, no-store`. Se debe invalidar cualquier CDN o caché externa previamente configurada durante el despliegue.                                                                                                                                                       |
| VERIFIED, PENDING     | Imágenes               | En un HTTPS local con certificado de prueba y uploads aislados, una imagen SVG sintética sirvió 200 y se mostró tanto en Shop como en la vista previa; archivo ausente y ruta Research devolvieron 404. La validación rechaza URL externa, esquemas inseguros y rutas manipuladas. Falta probar carga mediante el flujo editorial de medios y sus permisos para una imagen autorizada real. |
| VERIFIED              | Duplicados             | La restricción única por proveedor y URL rechazó un duplicado en PostgreSQL. Dos URLs distintas o proveedores distintos pueden representar el mismo producto; matching semántico queda DEFERRED.                                                                                                                                                                                            |
| PENDING               | Transición real        | No se ha inspeccionado producción; la retirada del afiliado heredado puede ocultar enlaces actuales. La activación comercial y la decisión sobre cada entrada requieren preflight real y revisión.                                                                                                                                                                                          |
| PENDING               | Regresiones            | Las pruebas e2e de autenticación y comercio con proveedor simulado y las de permisos de Shop pasaron (16 pruebas) en el clon con `NODE_ENV=test` y `JANO_REALM=test`; no se ha repetido un ciclo completo contra Stripe sandbox, colecciones, Research Studio y Publication ni una auditoría independiente de seguridad y accesibilidad. No activar comercialmente hasta completarlos.      |

### Rendimiento observado

Pruebas locales secuenciales sin carga concurrente; PostgreSQL 16 en Docker y Node en el
mismo equipo. Son muestras pequeñas, no objetivos de producción. En `publicEntityOffers`,
50 lecturas tras cinco calentamientos: flag apagado mediana 0,001 ms, p95 0,002 ms y 2
bytes; activo sin ofertas 0,861/1,084 ms y 2 bytes; una oferta 0,815/1,005 ms y 262
bytes; cinco ofertas 1,018/1,309 ms y 1.306 bytes. Se observaron cero consultas SQL con
flag apagado y tres tanto con una como con cinco ofertas; en esa muestra el número de
consultas no creció por oferta.

En ensayos separados y no aleatorizados, con HTTPS local y proxy, 20 peticiones calientes al detalle de Abaporu con el flag
apagado midieron mediana/p95 10,65/13,04 ms y 77.114 bytes de JSON; con una oferta
y el flag activo midieron 7,74/9,17 ms y 77.465 bytes de JSON; con cinco, 9,05/10,58 ms y
78.665 bytes. El SSR midió 46,10/55,86 ms y 524.117 bytes con el flag apagado; 35,15/37,34 ms y 526.679 bytes con una,
y 37,60/47,59 ms y 528.832 bytes con cinco. Las diferencias temporales entre ejecuciones reflejan ruido y no demuestran una mejora
de rendimiento. La entidad Academia sin ofertas midió
7,25/8,89 ms y 38.620 bytes de JSON, pero su complejidad es distinta y no constituye una
comparación controlada. Sin ofertas no se realizan peticiones al proveedor: el backend
hace la lectura local y las imágenes solo se sirven desde el propio origen autorizado.

### Base vacía y restauración

La migración histórica `20260830234500_editorial_mannerism_and_early_modern_relations`
exige las entidades `manierismo` y `edad-moderna` y el tipo de relación
`BELONGS_TO_PERIOD`; opcionalmente modifica Barroco y Rococó e inserta fuentes. Una
base vacía alcanza esa migración antes de disponer necesariamente del catálogo sembrado
y falla con P3018. No se ha reescrito la migración ni alterado el contenido para forzar
la prueba. Afecta a instalaciones nuevas o restauraciones que intenten reconstruirse
solo desde migraciones sin los datos requeridos. Un respaldo restaurado con su historial
completo puede continuar con las migraciones aditivas de Shop, como se comprobó en el
clon local. Es deuda anterior y bloquea declarar reproducible una instalación nueva; no
prueba por sí sola que un destino existente esté preparado para desplegar Shop.

Para preparar un entorno de prueba reproducible, crear un clon aislado de una copia local
con historial Prisma completo y uploads correspondientes, verificar que su nombre y host
son los de prueba, y ejecutar `prisma migrate deploy` allí. No usar la base de uso
habitual como destino de fixtures. El intento sobre base vacía quedó documentado en
`jano_entity_shop_test`; no usar esa base como referencia de una instalación completa.

## Procedimiento operativo propuesto: requiere autorización de despliegue

1. Revisar la versión Git, diferencias, migraciones y estado del destino. Confirmar
   `ENTITY_SHOP_ENABLED=false`, acceso restringido al fichero de entorno y que las
   versiones anteriores también mantienen las restricciones de lectura existentes.
2. Antes de retirar la exposición heredada, ejecutar el preflight de solo lectura que se
   describe abajo y revisar cada slug afectado. No se ha hecho en producción.
3. Verificar espacio, restauración previa y respaldo coordinado de PostgreSQL y uploads.
   El procedimiento oficial `infra/scripts/prod.sh deploy` detiene escrituras, crea y
   verifica ese respaldo y aplica `prisma migrate deploy`; conservar copia externa.
4. Solo con autorización, desde la raíz de la versión revisada y con el flag en falso:

   ```sh
   release=$(git rev-parse --short=12 HEAD)
   bash infra/scripts/prod.sh preflight "$release"
   bash infra/scripts/prod.sh deploy "$release"
   bash infra/scripts/prod.sh status "$release"
   bash infra/scripts/prod.sh healthcheck "$release"
   ```

5. Comprobar que los dos endpoints públicos de Shop están vacíos, que la pestaña no
   aparece y que Sources, detalle, grafo, búsqueda, colecciones, Research, Publication,
   suscripciones y Stripe conservan su comportamiento. Purgar cachés externas.
6. Revisar resultados heredados y permisos de imágenes. En administración, crear un
   proveedor, comprobar dominio y habilitarlo; crear oferta con título en ambos idiomas,
   categoría y URL HTTPS, y verificar cualquier precio y fecha. Buscar entidades y guardar
   asociaciones. Revisar vista previa y publicar oferta y asociaciones por separado.
7. Solo tras autorización comercial, cambiar `ENTITY_SHOP_ENABLED=true` en el fichero
   privado de producción y aplicar la configuración con el procedimiento oficial de
   despliegue aprobado. Comprobar la ficha de cada entidad, aviso y destino sin comprar.
8. Para cerrar la exposición, volver el flag a `false`, aplicar la configuración mediante
   el procedimiento oficial y purgar cachés externas; verificar API y HTML anónimos.
   Si se necesita volver de versión y el esquema es compatible, usar
   `bash infra/scripts/prod.sh rollback <release-anterior> --schema-compatible` tras
   autorización. Una versión anterior puede volver a mostrar afiliados heredados: evaluar
   esa exposición antes del rollback. Para incompatibilidad de esquema restaurar el par
   PostgreSQL/uploads en un entorno aislado siguiendo el runbook de producción.

### Preflight de afiliados: solo lectura

No se ha ejecutado en producción. En una copia aislada con la configuración heredada y la
versión revisada, el comando indicado arriba para `entity-shop-legacy.ts` produce por slug
el origen, estado, caducidad y resultado sin imprimir URLs o credenciales. En el host real,
una vez que una versión que incluya el script compilado esté desplegada **con el flag
apagado**, el operador autorizado puede ejecutarlo sin `--apply` dentro del backend:

```sh
export JANO_RELEASE='<release-revisada>'
docker compose --env-file infra/.env.production -f infra/docker-compose.prod.yml \
  exec -T backend node dist/scripts/entity-shop-legacy.js
```

Esta lectura posterior al despliegue no sustituye la comprobación previa del impacto de
retirar el enlace heredado. Antes de desplegar, inspeccionar en modo lectura los recuentos
y slugs de `AffiliateLink` y la presencia de `JANO_AFFILIATES` en el proceso, sin mostrar
su contenido; contrastar contra una copia aislada para el resultado migrable. Conservar
el informe con acceso restringido. No ejecutar el script con `--apply` en producción.

Con el operador situado en el host correcto y `JANO_RELEASE` establecido como arriba,
las siguientes consultas anteriores al despliegue solo leen. El resultado contiene slugs,
no las URLs; las cuentas de expirados y desactivados pueden solaparse:

```sh
docker compose --env-file infra/.env.production -f infra/docker-compose.prod.yml \
  exec -T db sh -c 'psql -X -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT count(*) AS total,
       count(*) FILTER (WHERE enabled AND "expiresAt" > now()) AS activos,
       count(*) FILTER (WHERE "expiresAt" <= now()) AS expirados,
       count(*) FILTER (WHERE NOT enabled) AS desactivados
FROM "AffiliateLink";
SELECT a.slug, a.enabled, a."expiresAt" <= now() AS expirado,
       e.id IS NOT NULL AS entidad_existe,
       (length(trim(a.es)) > 0 AND length(trim(a.en)) > 0) AS textos_presentes
FROM "AffiliateLink" a LEFT JOIN "Entity" e ON e.slug = a.slug ORDER BY a.slug;
SQL

docker compose --env-file infra/.env.production -f infra/docker-compose.prod.yml \
  exec -T backend node -e '
    const raw = process.env.JANO_AFFILIATES;
    if (!raw) { console.log("JANO_AFFILIATES: vacío o ausente"); process.exit(0); }
    try {
      const data = JSON.parse(raw);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw Error();
      console.log(JSON.stringify({configurado:true, slugs:Object.keys(data).sort()}));
    } catch { console.log("JANO_AFFILIATES: configuración inválida"); process.exitCode = 1; }
  '
```

La tabla prevalece sobre la configuración cuando comparten slug. Estas consultas no
clasifican la seguridad de las URLs de la configuración ni confirman que sus slugs
existan; el análisis completo y la lista migrable deben obtenerse en la copia aislada
con el script de preflight. Una entrada válida activa podría dejar de verse al desplegar
esta versión: no aprobar el despliegue hasta revisar ese impacto.

## Preparación

- **Funcionalmente implementado:** sí, para gestión manual y presentación básica.
- **Verificado localmente:** recorrido principal, permisos y casos descritos; matriz completa pendiente.
- **Preparado para despliegue inactivo:** pendiente de preflight de afiliados reales,
  revisión de cachés, regresiones y autorización. La versión ya suprime el enlace heredado.
- **Preparado para activación comercial:** no; faltan revisión editorial/comercial,
  imágenes, permisos, pruebas y decisión sobre datos heredados.

### Resultado de validación

- Backend: 91 suites, 530 pruebas unitarias aprobadas. Frontend: 112 suites, 479
  pruebas aprobadas. Integración Nest/PostgreSQL: 16 pruebas aprobadas entre autenticación,
  comercio simulado y permisos de Shop. Matriz de lectura: doce aserciones en transacción
  revertida. Una primera ejecución e2e combinó un realm de desarrollo con `NODE_ENV=test`
  y falló por configuración; la ejecución repetida con ambos en `test` pasó.
- Typecheck y builds de backend y frontend: correctos. Lint de archivos modificados:
  correcto. Lint global: dos fallos previos `eqeqeq` en
  `frontend/src/app/features/graph/graph-inspector-panel.component.html:62,65`.
- Evidencia visual en `output/playwright/entity-shop/hardened-*` y `four-tabs.png`.
  Las capturas usan HTTPS y datos sintéticos en un clon local; no contienen productos
  reales. La última modificación añade ocultación de imagen rota, cubierta por un test
  de componente posterior a esas capturas.

### Clasificación por requisito de estabilización

| Nº  | Estado                | Causa, impacto y resolución                                                                                                                                                                |
| --- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | VERIFIED              | Modelos, API, flag, administración y migración heredada conservados.                                                                                                                       |
| 2   | VERIFIED, PENDING     | Free, Premium, ADMIN, anónimo y JWT vencido probados con guardas reales. Falta repetir esos recorridos en navegador con todas las cuentas y comprobar revocación en una sesión ya abierta. |
| 3   | VERIFIED, PENDING     | Casos principales en PostgreSQL y límites temporales en test unitario; faltan combinaciones exhaustivas con múltiples ofertas y cambios durante una sesión abierta.                        |
| 4   | VERIFIED, PENDING     | SSR, navegación, vuelta/avance, foco y móvil probados en Chrome. Falta validación con lector de pantalla y dispositivos adicionales; sin ella no se acredita toda la accesibilidad.        |
| 5   | VERIFIED, PENDING     | Render de imagen sintética alojada y rechazo de rutas inseguras probados. Falta el recorrido editorial completo de carga, publicación y autorización de una imagen.                        |
| 6   | IMPLEMENTED, VERIFIED | Claves ES/EN añadidas; vista previa y administración inspeccionadas en ambos idiomas. Falta una revisión lingüística humana integral.                                                      |
| 7   | IMPLEMENTED, VERIFIED | La vista previa reutiliza el componente público y no permite abrir enlaces; la paridad de contenido se prueba en ambos idiomas.                                                            |
| 8   | VERIFIED, PENDING     | Medidas locales registradas; no hay ensayo concurrente, navegación prolongada ni medición en infraestructura de destino.                                                                   |
| 9   | VERIFIED, PENDING     | Tests generales y comercio simulado pasan. Faltan recorridos completos contra sandbox de Stripe y comprobaciones manuales de todos los dominios citados.                                   |
| 10  | BLOCKED               | No existe evidencia de una inspección autorizada del estado real de producción. Hay preflight documentado; revisión de slugs y decisión editorial obligatorias antes del despliegue.       |
| 11  | BLOCKED               | El historial no reconstruye una base vacía sin catálogo previo. Hay clon restaurado reproducible; una instalación nueva requiere resolver la deuda histórica fuera de Shop.                |
| 12  | VERIFIED, DEFERRED    | URL única por proveedor probada. Matching entre URLs o proveedores se aplaza por alcance.                                                                                                  |
| 13  | VERIFIED, PENDING     | Suites, typechecks, builds, lint y capturas ejecutados; persisten dos fallos de lint ajenos y las pruebas manuales específicas indicadas arriba.                                           |
| 14  | IMPLEMENTED, PENDING  | Procedimiento propuesto documentado; requiere ensayo y autorización en destino. No se ha desplegado.                                                                                       |
| 15  | IMPLEMENTED           | Este informe distingue estado funcional, prueba local y preparación de despliegue y activación.                                                                                            |

## Preflight de producción · 19 de diciembre de 2026

Inspección de solo lectura previa al despliegue. Host `1710studios`, ruta
`/srv/apps/jano`, release anterior `819173eb9151`, árbol limpio, backend, frontend y
PostgreSQL sanos. Cloudflared está activo y la comprobación HTTPS de disponibilidad
respondió 200. Las 93 migraciones aplicadas coinciden por checksum con el repositorio;
las dos migraciones aditivas de Shop estaban pendientes y no había migraciones fallidas.

La tabla heredada `AffiliateLink` tenía cero registros y `JANO_AFFILIATES` estaba vacío o
ausente: no se observó ningún enlace heredado activo que el despliegue pudiera ocultar.
La base contenía 1.094 entidades, 2.019 relaciones, 1.472 referencias de fuentes, siete
colecciones, 17 guardados, 12 proyectos de investigación y siete versiones de publicación.
Las cuentas eran seis Free; había cero órdenes y pagos comerciales en la base inspeccionada.

`JANO_STRIPE=true`, `JANO_CHECKOUT=false` y `JANO_LIVE_AUTHORIZED=false`; el flag de Shop
no estaba configurado en la versión anterior. La auditoría de Stripe Live mediante GET
comprobó precios, Portal, recursos financieros y webhook sin generar operaciones. Señaló
que no hay registro fiscal activo, cuestión pendiente para cualquier venta futura. La
comprobación equivalente del sandbox pasó con GET, sin cargos.

El volumen de PostgreSQL ocupa aproximadamente 66 MB y uploads 1,4 GB. El almacenamiento
configurado para backups tenía 13 GB libres. La versión anterior conservaba sus imágenes
de backend, frontend y migración. El procedimiento oficial realiza respaldo coordinado y
comprueba archivos antes de migrar; esta inspección no es una copia nueva ni demuestra por
sí sola una restauración completa.
