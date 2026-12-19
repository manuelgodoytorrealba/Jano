# Auditoría inicial: Shop contextual de entidades

Auditoría inicial histórica. Para el avance posterior y los límites actuales, consultar
[entity-shop-status.md](entity-shop-status.md).

## Avance local del 19 de diciembre de 2026

La base de desarrollo consultada contiene cero filas `AffiliateLink` y el contenedor
backend local no tiene `JANO_AFFILIATES` configurado. No se ha consultado producción.
La respuesta pública de entidad ya no expone el afiliado heredado; los datos y la
administración heredados permanecen intactos. Se ha preparado una migración aditiva
para proveedores, ofertas y asociaciones y una lectura pública independiente con
`ENTITY_SHOP_ENABLED=false` por defecto. La migración no se ha aplicado.

La gestión administrativa, la migración idempotente de enlaces heredados, la interfaz
Shop y su navegación aún no existen. No activar el flag ni desplegar este avance:
el endpoint nuevo no constituye una funcionalidad completa y la supresión del enlace
heredado puede afectar a instalaciones que sí tengan enlaces configurados.

## Situación observada

- El detalle público usa `EntityDetailViewComponent`. Sus pestañas Context, Sheet,
  Relations y Sources se definen en `entity-detail-view.component.ts` y sus paneles
  en el HTML correspondiente. Sources representa referencias y créditos de medios.
  La navegación por teclado depende de la lista de pestañas y el estilo de escritorio
  define explícitamente cuatro columnas en `entity-information-tabs.scss`.
- La ubicación propuesta para Shop es una quinta pestaña junto a Sources, visible
  solo si hay ofertas públicas. La lista visible también debe controlar la restauración
  de navegación y el recorrido por teclado; revisar la adaptación móvil y SSR.
- `Entity`, `Source` y `SourceRef` viven en el esquema Prisma. Las ofertas necesitan
  tablas propias y una asociación indexada a entidades, sin utilizar relaciones del
  grafo ni referencias documentales.
- Existe `AffiliateLink`, con una sola entrada por slug, URL, textos, fecha de
  expiración y activación. `EntityReadService` lo consulta y, si no hay registro,
  contempla `JANO_AFFILIATES`; `ReadingLinksComponent` lo muestra dentro de Context.
  No ofrece catálogo compartido, proveedores, orden por entidad ni los estados
  requeridos. Su comportamiento previo debe evaluarse expresamente para evitar que
  quede una vía comercial activa al desactivar el futuro Shop.
- `CommerceModule` gestiona también Stripe, membresías y publicaciones. Su indicador
  de ventas no es un interruptor adecuado para Shop. La administración existente de
  afiliados está en `admin/commerce`; sus DTO y guardas ofrecen patrones, no un modelo
  suficiente para esta funcionalidad.
- Las rutas requieren JWT por defecto; `@Public()` abre una ruta y `RolesGuard` valida
  los roles declarados. Los endpoints administrativos nuevos deben aplicar ambas
  capas de autorización de acuerdo con los controladores existentes.
- Los estilos del detalle emplean variables de tema y `AppAppearanceService` aplica
  los modos claro y oscuro. La aplicación dispone de traducciones en español e inglés.
  Las ofertas deben renderizar texto como texto y validar URLs HTTPS sin credenciales
  tanto al guardar como antes de presentar enlaces e imágenes.

## Trabajo pendiente

Diseñar y revisar el esquema y migración aditiva; implementar proveedores, ofertas,
asociaciones y su administración; resolver la compatibilidad con el afiliado heredado;
añadir un flag independiente apagado por defecto; integrar y probar la pestaña; ejecutar
la matriz de seguridad, accesibilidad, idiomas, roles y regresión, incluidos navegador
y capturas. No se han ejecutado pruebas ni se ha desplegado o modificado la base de datos.
