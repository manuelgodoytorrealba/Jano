# Comercio, biblioteca y acceso editorial

## Decisión y auditoría previa del 17 de diciembre de 2026

Base local 908ecd42 con cambios de ediciones y simulador aún sin confirmar en Git. Repetición de npm run test antes de modificar el dominio, 510 pruebas Nest y 447 Angular aprobadas. PostgreSQL local tiene 91 migraciones finalizadas, 5 usuarios, 1023 entidades y 2062 relaciones con estado publicado (el estado por sí solo no verifica ambos extremos), seis instantáneas y una compra de prueba. Cero suscripciones de prueba. Sin Stripe configurado. No se consultó producción.

| Sistema                       | Estado actual                                                               | Riesgo                                                       | Acción necesaria                                                                                  | Prioridad |
| ----------------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | --------- |
| Nest 11, Prisma 7, PostgreSQL | Módulos por dominio, User.plan sin evidencia financiera                     | Escalada si el plan decide lectura                           | Proyección transaccional con claves de entorno                                                    | P0        |
| Publicación                   | Instantáneas independientes, filtro ligado al simulador, borrado en cascada | Apagar la demo descubre capítulos o borrar retira una compra | Separar oferta, derechos y venta, bloquear borrado con FK                                         | P0        |
| Stripe                        | Solo TestPurchase y TestSubscription                                        | Sin prueba de fondos ni conciliación                         | Aislar demo, verificar firma y reconsultar Stripe                                                 | P0        |
| Autenticación                 | JWT en cookie, authVersion, estado y rol recargados, guard global           | Orígenes, referencias directas y escalada                    | Derivar titular del JWT, validar origen y rol                                                     | P0        |
| SSR y ficheros                | Interceptor reenvía cookie, detalle sin caché, uploads/research bloqueado   | HTML privado, respuestas públicas y medios                   | Desactivar caché privada y transferencia, probar vista previa. Solo medios públicos en el archivo | P0        |
| Infraestructura               | Compose y prod.sh coordinan parada, copia y migración                       | Secretos, copias en contexto Docker, reversión de derechos   | Excluir copias, separar flags y probar restauración en clon                                       | P0        |
| Dependencias                  | npm audit --omit=dev da 1 crítica, 3 altas y 1 moderada                     | Herramientas y transitivas                                   | Actualizar versiones compatibles y repetir                                                        | P0        |
| Fiscalidad                    | Sin vendedor, registros ni términos aprobados                               | Contratación inválida                                        | Mantener venta cerrada, validar con asesoría                                                      | P0        |
| Colecciones y guardados       | Sin límites, guardado de entidad sin filtrar estado                         | Carrera, acceso a retirados                                  | Serializar altas por usuario, filtrar publicados                                                  | P1        |
| Angular 21, i18n              | Login conserva destino, registro lo pierde                                  | Compra interrumpida                                          | Conservar navegación, ES y EN, teclado                                                            | P1        |
| Correo                        | MailService, Resend, consola en desarrollo, recuperación                    | Duplicados y errores                                         | Reutilizar transporte, bandeja transaccional                                                      | P1        |
| Administración                | Guard de roles, métricas técnicas                                           | Sin trazabilidad financiera                                  | Panel restringido, registro de acciones                                                           | P1        |
| SEO                           | SeoService parcial, sin sitemap dinámico                                    | Descubrimiento escaso                                        | Landing independiente y metadatos SSR                                                             | P2        |
| Afiliación                    | JSON opcional, HTTPS, indicación comercial                                  | Caducidad y medición                                         | Control editorial y bajas sin alterar el grafo                                                    | P2        |
| Analítica                     | Señales de descubrimiento personales separadas                              | Perfilado innecesario                                        | Agregados voluntarios y conversiones desde cobros                                                 | P2        |
| Rendimiento                   | Sin muestra real de visitantes comerciales                                  | Interpretar laboratorio como tráfico real                    | Medir en dispositivos y monitorizar tras autorización                                             | P3        |

Se reutilizan PublicationVersion, los guards de Nest, MailService, Prisma, el proxy y SSR Angular, SeoService y prod.sh. El archivo, los grafos y las relaciones conservan su dominio. Commerce posee las ofertas, la proyección financiera y los permisos. Una edición vendida se referencia por su clave inmutable. El lector exige un proyecto publicado para el catálogo. Las compras históricas conservan su instantánea y nunca reciben otra edición implícitamente. Se excluyen borradores y materiales de trabajo. Ninguna migración transforma pruebas en derechos financieros.

## Límites, catálogo y ediciones

Todas las investigaciones publicadas requieren una compra de la edición concreta o una suscripción vigente. Cada nueva publicación entra en el catálogo en cuanto tiene una versión publicada, sin registrar su ID a mano. Los artículos y las entidades públicas del archivo se mantienen abiertos. `backend/api/src/commerce/catalog.ts` centraliza los precios y la separación de entornos.

El catálogo y el detalle consultan `offer` en `entitlements.ts`. La respuesta sin derecho contiene la ficha de la versión publicada y la oferta. Quedan fuera el alcance, el índice, los capítulos completos o parciales, las fuentes, el grafo y las propuestas de lectura de la edición. El buscador solo compara título y resumen de la última ficha publicada. Los dos endpoints de investigación usan autenticación opcional, `private, no-store` y exclusión de la caché de transferencia de Angular.

En `/research`, `EntitiesExplorer3dComponent` dibuja el candado en cuanto hay una portada bloqueada. El final de la animación actualiza una señal que habilita el enlace y su foco de teclado. El candado abre `PublicationAccessComponent` en el mismo sitio. El botón de información sigue mostrando el resumen. Un enlace directo abre el mismo modal sobre la ficha pública. `OfferComponent` permite elegir antes de entrar. La URL de regreso y el enlace de verificación admiten únicamente `edition` o `membership` como preferencia de modalidad. Este valor no acredita ningún derecho, no acepta condiciones y no inicia un pago.

`entitlements.ts` comprueba usuario, entorno, estado, versión y vencimiento, independientemente de los interruptores de venta. Mantener `User.plan` por compatibilidad no otorga acceso. La consulta de `research-publication-read.service.ts` entrega por defecto la última edición publicada. La biblioteca usa `?edition=N` para recuperar solo versiones adquiridas del mismo proyecto, incluso después de salir del catálogo. La FK protege la instantánea frente a borrados en cascada. La política de retirada legal excepcional queda pendiente de aprobación. Una publicación nueva nunca sustituye la comprada. Ningún acceso de suscriptor se convierte en una compra.

`addWithinLimit` serializa altas con el registro del usuario en PostgreSQL cuando hay límite. Free admite topes independientes para colecciones y para el total de entidades e investigaciones guardadas. Una asociación dentro de una colección no se cuenta como otro guardado. Sin valores de negocio aprobados, los dos límites quedan abiertos. Una baja no ejecuta borrados. La lectura, eliminación y organización previas se conservan.

## Pago y suscripción

```mermaid
sequenceDiagram
    actor L as Lector
    participant J as JANO API
    participant P as PostgreSQL
    participant S as Stripe
    L->>J: Tipo, edición si procede, idioma y aceptación
    J->>S: Validar Price y Product
    J->>P: Cliente por entorno y reserva única
    J->>S: Sesión Checkout con clave de idempotencia
    S-->>L: Pago y autenticación alojados
    S->>J: Webhook firmado
    J->>P: Registrar ID del evento
    J-->>S: 200 tras persistir
    J->>S: Consultar sesión, facturas, cargos y disputas
    J->>P: Orden, pagos y avisos en una transacción
    L->>J: Consultar biblioteca y leer versión
    J->>P: Comprobar titular y derechos
```

Desde `/membership`, `LibraryComponent` recibe la oferta de suscripción en `GET /api/commerce/library` con `private, no-store`. El estado del plan procede de los derechos vigentes. Tener un cliente de Stripe solo habilita el portal de facturación. Una suscripción pendiente con Checkout abierto se puede retomar desde la biblioteca. Cuando el proveedor ya ha creado la suscripción y falta confirmar el pago, `membershipProcessing` permite esperar sin ofrecer otra alta ni enviar identificadores de Stripe al navegador. Si se vuelve de Checkout con un pedido pagado que tiene una investigación de origen, la biblioteca enlaza a esa investigación. Solo la compra individual fija la versión.

`stripe.service.ts` exige correo verificado y precio correcto. El DTO requiere `versionId` para comprar una edición. La suscripción directa desde la biblioteca lo omite. Si se envía, el servidor valida que sea la última versión publicada en ambas modalidades. La oferta identifica las condiciones vigentes. Al cambiar de modalidad se reinician las dos casillas independientes de aceptación y de solicitud de inicio inmediato. El DTO exige dos valores booleanos verdaderos y el servidor rechaza la versión contractual desactualizada antes de crear reservas. Se guardan modalidad, idioma, versión y fecha de aceptación conjunta. Conservar en el archivo legal el texto de cada versión. El identificador de cliente se obtiene desde el JWT y la BD. La reserva única distingue usuario, entorno y edición o suscripción. Una sesión abierta se reutiliza. Al expirar se libera la reserva tras sincronizar. La [idempotencia de Stripe](https://docs.stripe.com/api/idempotent_requests) tiene una ventana limitada. Ante una respuesta perdida, se busca la sesión del cliente con la referencia local antes de liberar la reserva. Se evita reintentar a ciegas después de 23 horas.

El registro y el reenvío de verificación admiten un ID de publicación limitado a letras, dígitos, guion y guion bajo. El correo dirige al propio dominio, sin aceptar una URL externa. El navegador verifica el token del fragmento una sola vez y limpia la barra de direcciones. Los enlaces anteriores con token en la consulta siguen funcionando.

El retorno a `/membership?order=…` selecciona una orden de la biblioteca del titular. El navegador consulta el estado y ofrece una nueva comprobación manual. Tras volver del Portal a `/membership?portal=return` se actualiza durante 15 segundos para recibir los cambios de suscripción. El aviso de impago lleva a la gestión del método de pago. No escribe el resultado. [Checkout y entrega](https://docs.stripe.com/checkout/fulfillment) y [Portal del cliente](https://docs.stripe.com/customer-management).

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> paid: cargo confirmado
    pending --> failed: error de pago
    pending --> expired: sesión expirada
    failed --> paid: recuperación acreditada
    paid --> paid: renovación pagada
    paid --> disputed: disputa abierta
    disputed --> paid: ganada
    paid --> refunded: reembolso total
    paid --> failed: impago
    paid --> expired: baja efectiva
```

`projection.ts` coteja sesión, titular, importe, moneda y Price. Solo se admite el caso de una línea, una unidad y pago completo con tarjeta. Los casos con ajustes o pagos fraccionados requieren conciliación y validación adicional. En suscripciones se contrasta estado activo, factura abonada, intención, cargo capturado y fecha de fin de la línea pagada. Una baja programada mantiene el acceso durante el periodo pagado y excluye la suscripción del MRR proyectado. La reactivación es posible antes del vencimiento según la configuración del Portal. Un impago impide el acceso cuando Stripe deja de marcar la suscripción como activa. No se concede periodo de gracia ficticio. Una disputa abierta o perdida suspende la prestación afectada. Un reembolso total la revoca y uno parcial registra la devolución sin eliminarla. Validar estos criterios comerciales antes de operar. [Ciclo de suscripción](https://docs.stripe.com/billing/subscriptions/webhooks), [cancelaciones](https://docs.stripe.com/billing/subscriptions/cancel), [devoluciones](https://docs.stripe.com/refunds) y [disputas](https://docs.stripe.com/disputes/api).

## Recepción, recuperación y notificaciones

- `main.ts` conserva el cuerpo original. `POST /api/commerce/stripe` verifica la firma y modo vía SDK antes de crear `CommerceEvent`. La clave de evento es única. No se persiste el JSON de Stripe. La ruta no usa JWT. [Firma y reintentos](https://docs.stripe.com/webhooks).
- `reconciliation.service.ts` procesa trabajo cada cinco segundos y relee Stripe, incluso si el aviso es antiguo. Dentro de un lote de eventos ya recibidos solo se repite la consulta del pedido si falló. Los eventos de otros lotes siempre vuelven a consultar al proveedor. Los cargos conocidos y las suscripciones se acotan al pedido correspondiente. Cuando hay carreras, la actualización exige el `syncedAt` leído originalmente. Cargos únicos por ID, cambios y avisos se confirman juntos. Los fallos usan espera exponencial hasta una hora. Los pedidos pendientes se revisan de nuevo tras dos minutos y las proyecciones vigentes cada día. No se conceden permisos por un evento aislado o un parámetro de URL.
- La recuperación coteja las sesiones conocidas y operaciones locales con referencia. Una compra externa sin pedido JANO no crea derechos. Para alto volumen hay que paginar la administración, limitar el barrido de históricos y medir la carga antes de aumentar concurrencia. Un pedido anómalo puede retrasar la conciliación de otros del mismo cliente.
- `CommerceNotice` conserva intentos y estado, con un máximo de doce entregas y clave idempotente para Resend. `MailService` comunica acceso, cambios, renovaciones, fallos y devoluciones. Stripe conserva el justificante. Revisar la configuración para evitar dos correos de facturación por evento. `EditorialAlertsService` comprueba consentimiento explícito, cuenta verificada y edición publicada. Al suscribirse se salta el archivo anterior. No habilitar este canal sin revisión de bajas y política de comunicación.
- Las métricas de ingresos se calculan sobre pagos, no sobre eventos del navegador. Se muestran bruto, impuestos, comisiones y devoluciones. Con datos parciales o ajustes el neto queda sin calcular. MRR representa el importe mensual de membresías pagadas activas que no están cancelando. Conversión es pedidos con pago entre pedidos con sesión, no visitantes únicos. Las bajas cuentan órdenes en cancelación o vencidas después de haber pagado. No es una tasa de churn. Los importes de prueba no son ingresos contables.

## Navegación, privacidad y descubrimiento

`/jano` tiene URL propia y se abre desde la marca para invitados. Se conservan `/` → `/home`, `/entities`, `/entity/:slug`, `/research` y `/research/:id`. La biblioteca de ediciones es `/membership`, la organización personal sigue en `/my-space`, y las operaciones en `/admin/commerce`. La landing usa relaciones justificadas del archivo, fuentes visuales existentes y el catálogo publicado. Las fichas admiten firma editorial pública opcional. El idioma de la interfaz no garantiza traducción editorial del corpus.

`SeoService` genera títulos, descripción, Open Graph, canonical, enlaces de idioma y JSON-LD. El contenido restringido se indica con [marcado de contenido de pago](https://developers.google.com/search/docs/appearance/structured-data/paywalled-content). `frontend/src/server.ts` sirve robots y sitemap sin datos personales. No se habilita acceso especial a robots. El lector público oculta contenido de secciones bloqueadas antes de devolver el DTO. La caché privada y la exclusión de transferencia son defensa adicional. Los materiales de Research permanecen bloqueados en uploads. Los medios del archivo que ya eran públicos siguen siendo públicos. No alojar originales comerciales exclusivos en esas carpetas.

Los eventos opcionales son landing, explore, publication, preview, register_start, register_complete, edition, membership, read, return, related y affiliate. El consentimiento local es revocable y se respeta Do Not Track. Cada envío tiene un UUID de deduplicación, sin identidad persistente ni cookies de analítica. Los totales no permiten reconstruir recorridos por persona. Las órdenes y pagos identifican el inicio de Checkout, la confirmación y las bajas. Los clics comerciales son agregados. No se transmite el ID de la entidad o del comprador a servicios de analítica. El registro de afiliación acepta enlaces HTTPS revisados, texto en ambos idiomas, estado y vencimiento. No interviene en la recomendación de relaciones.

## Documentos operativos

- [Entornos, pruebas del proveedor, despliegue y recuperación](../commerce-runbook.md)
- [Estado de entrega, amenazas, capturas y validaciones pendientes](../commerce-release.md)
