# JANO · Operación comercial

El [informe del sandbox](commerce-release.md) recoge la validación inicial. La aplicación base está en producción con ventas cerradas. Esta revisión de claves restringidas requiere autorización de despliegue. Los cobros requieren una autorización independiente.

## Conectar el sandbox de Manuel

La configuración inicial se completó el 17 de diciembre de 2026. El reenvío quedó ejecutándose como servicio transitorio de la sesión Linux de Manuel, independiente de la terminal. Se verificó una expiración real del sandbox con HTTP 200. No está instalado como servicio de arranque. Antes de iniciar otro listener, comprobar el actual.

```bash
systemctl --user is-active jano-stripe-sandbox.service
```

Si responde `active`, ya está escuchando. Para detener el reenvío temporal usar `systemctl --user stop jano-stripe-sandbox.service`. Si ya no está activo y se quiere retomar con la configuración guardada, ejecutar el bloque del paso 3 una sola vez. Ese arranque en primer plano sí necesita la terminal abierta. Comprobar `sandbox=true` antes de interactuar con Checkout. En desarrollo `sales=true` solo abre el sandbox. Si se detiene el asistente se interrumpe el reenvío y siguen vigentes los interruptores del archivo privado.

El archivo local es `/home/manuel/Desarrollos/Jano/infra/.env`. Pertenece a Manuel, tiene permisos 600 y está excluido de Git y del contexto de Docker. El backend se configura desde `infra/docker-compose.yml`. El archivo de Prisma `backend/api/.env` y el de producción `infra/.env.production` tienen otras funciones. Nunca envíes credenciales en el chat, por Git, como argumento de una orden, en capturas o en la salida de `docker compose config`. El acceso al daemon de Docker equivale a acceso a las variables del contenedor.

1. En el [Dashboard de Stripe](https://dashboard.stripe.com/) selecciona el sandbox de JANO y comprueba que ves los dos Price ID. Abre Desarrolladores → Claves de API. Guarda la clave **secreta de pruebas** que empieza por `rk_test_` o `sk_test_` en `STRIPE_SECRET_KEY=`. El navegador se redirige al Checkout alojado. Esta integración no utiliza la clave publicable. [Claves y separación de entornos](https://docs.stripe.com/keys).
2. Deja `STRIPE_WEBHOOK_SECRET` y `STRIPE_PORTAL_CONFIG` vacíos la primera vez. Las claves de API y el secreto de firma tienen funciones distintas. La [CLI de Stripe](https://docs.stripe.com/cli/listen) proporciona un secreto local para los eventos que reenvía.
3. En una terminal local ejecuta lo siguiente desde la raíz. El primer comando de Node comprueba formato, permisos y CLI sin contactar con Stripe. El segundo requiere la clave y solo admite el entorno de desarrollo y una clave de prueba.

```bash
cd /home/manuel/Desarrollos/Jano
export PATH="$HOME/.nvm/versions/node/v22.23.4/bin:$HOME/bin:$PATH"
chmod 600 infra/.env
node infra/scripts/stripe-sandbox.mjs --check
node infra/scripts/stripe-sandbox.mjs
```

El asistente comprueba los precios remotos y verifica el modo de prueba. Entrega la clave a la CLI solo en el entorno del proceso hijo. Captura `stripe listen --print-secret` por una tubería privada y guarda el resultado `whsec_…` sin imprimirlo. Obtiene o crea una configuración de [Customer Portal](https://docs.stripe.com/api/customer_portal/configurations/create) de pruebas con historial de facturas, actualización de método de pago y cancelación al cierre del periodo, sin cambios de plan. Escribe su identificador `bpc_…` y los dos interruptores de prueba en el archivo privado mediante sustitución atómica. No cambia productos ni precios. Recrea **solo backend** y deja corriendo el reenvío a `http://127.0.0.1:3000/api/commerce/stripe`. Mantén abierta la terminal. La lista exacta de eventos está en `infra/scripts/stripe-sandbox.mjs`. Si cambia el sandbox, utiliza credenciales, Price ID, base de datos de pruebas y Portal propios. Vacía los dos campos generados y repite la verificación.

El equivalente para aplicar un cambio manual de entorno es el siguiente. Un reinicio simple conserva el entorno anterior. Con el código ya construido, no se recrean frontend ni PostgreSQL.

```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml up -d --no-deps --force-recreate backend
curl --fail http://localhost:3000/api/health/ready
curl --fail http://localhost:4200/api/commerce/catalog
```

Si se interrumpe el listener, Stripe puede haber procesado una operación pendiente de proyectar. Vuelve a lanzar el asistente y concilia desde el panel. Para cerrar nuevas ventas deja `JANO_CHECKOUT=false` y recrea backend. Mantén el procesador y el reenvío hasta conciliar operaciones y gestionar suscripciones activas. No vuelvas a ejecutar el asistente de inicio mientras quieras mantener cerrado el Checkout.

### CLI en Ubuntu x86_64

Está instalada para Manuel en `/home/manuel/bin/stripe`, versión 1.56.4. No requiere sudo ni un inicio de sesión independiente si usas el asistente. Para reproducir la instalación en esta arquitectura se usa el [paquete oficial de Linux](https://github.com/stripe/stripe-cli/releases/tag/v1.56.4) y la huella SHA-256 publicada por GitHub. Para otras plataformas sigue la [guía de instalación de Stripe](https://docs.stripe.com/cli/install).

```bash
set -eu
directorio=$(mktemp -d)
curl -fLsS https://github.com/stripe/stripe-cli/releases/download/v1.56.4/stripe_1.56.4_linux_x86_64.tar.gz -o "$directorio/stripe.tar.gz"
echo "d0e3f0d3dcdd079cf5aa50358bac476da40d990b52b33bde7c714ee876abac2b  $directorio/stripe.tar.gz" | sha256sum --check
tar -xzf "$directorio/stripe.tar.gz" -C "$directorio" stripe
install -Dm755 "$directorio/stripe" "$HOME/bin/stripe"
"$HOME/bin/stripe" version
```

### Configuración del backend

| Variable                                               | Valor o función                                                                                                                                        |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| JANO_REALM                                             | development local, test en la suite, staging en una instalación aislada y production fijado en Compose productivo                                      |
| JANO_TEST_CHECKOUT                                     | false. La demo heredada solo se admite en desarrollo sin Stripe                                                                                        |
| STRIPE_EDITION_PRICE                                   | price_1UnTkzFG2B3IOgf8CNTtrxgB en el sandbox de JANO                                                                                                   |
| STRIPE_MEMBERSHIP_PRICE                                | price_1UnTlhFG2B3IOgf8KcIsQXTJ en ese sandbox                                                                                                          |
| STRIPE_SECRET_KEY                                      | Clave del servidor de ese entorno. Preferir una clave restringida                                                                                      |
| STRIPE_WEBHOOK_SECRET                                  | Firma del listener local o del destino específico en Workbench                                                                                         |
| STRIPE_PORTAL_CONFIG                                   | Configuración del portal en la misma cuenta                                                                                                            |
| JANO_STRIPE / JANO_CHECKOUT                            | false inicialmente. Procesamiento de proveedor y apertura de nuevas ventas, respectivamente                                                            |
| JANO_LIVE_AUTHORIZED                                   | false. No cambiar durante pruebas                                                                                                                      |
| JANO_STRIPE_TAX                                        | false inicialmente en pruebas. Activar con precios de impuestos incluidos y registros fiscales de sandbox preparados. Producción lo exige desde código |
| FRONTEND_ORIGIN / APP_PUBLIC_URL                       | http://localhost:4200 durante el desarrollo. Origen HTTPS sin barra final en instalaciones remotas                                                     |
| JANO_TERMS_VERSION / JANO_LEGAL_URL / JANO_CONTACT_URL | Identificador de la versión contractual y URL HTTPS revisadas. Pendientes                                                                              |
| JANO_FREE_COLLECTIONS / JANO_FREE_SAVES                | Vacías hasta decidir límites. Admiten enteros no negativos                                                                                             |
| JANO_ANALYTICS / JANO_EDITORIAL_MAIL                   | false. Consentimiento independiente de medición y de avisos de nuevas ediciones                                                                        |
| JANO_BYLINES                                           | JSON opcional que asigna un nombre público autorizado al ID numérico de edición. Nunca se deduce del correo del editor                                 |
| JANO_AFFILIATES                                        | JSON heredado de enlaces aprobados. Una fila de AffiliateLink tiene preferencia, incluso desactivada                                                   |
| MAIL_PROVIDER / RESEND_API_KEY / MAIL_FROM             | Resend y remitente verificado en producción. En desarrollo las verificaciones quedan en ficheros privados temporales del contenedor, sin URLs en logs  |

Los productos se comprueban en servidor por importe, moneda, actividad y frecuencia. En producción cada Product debe tener metadatos `jano_realm=production` y `jano_kind=edition` o `membership`, y los precios deben ser inclusivos. En prueba se admiten metadatos ausentes, nunca contradictorios. No reutilizar estos dos identificadores del sandbox en producción.

## Comprobación de Stripe sin crear operaciones

Desde el PC de operaciones con las dependencias del repositorio, Node 22.23.4 y el alias SSH de confianza `server` en zsh, ejecutar desde la raíz de JANO el comando del entorno que se quiere revisar.

```bash
bash infra/scripts/stripe-audit.sh sandbox
bash infra/scripts/stripe-audit.sh remote
```

El primer comando solo lee el sandbox local. El segundo envía el verificador en memoria por SSH y utiliza el SDK del backend en ejecución. Las credenciales permanecen en el servidor. No escribe archivos ni cambia el contenedor. Tras desplegar el verificador también se puede ejecutar `bash infra/scripts/stripe-audit.sh production` desde la raíz en el servidor. En los tres casos se usan únicamente GET de Stripe. Un resultado 0 confirma las comprobaciones automatizadas. El código 1 pide revisar una lectura o condición. El 2 indica configuración inválida o ejecución interrumpida. Una conexión SSH fallida también puede devolver 255.

### Credenciales y rotación

En el host de producción el archivo privado es `/srv/apps/jano/infra/.env.production`. Debe tener propietario correcto y modo 600, estar excluido de Git, sin enlaces ni líneas duplicadas. El script de producción carga el archivo como shell. Usar asignaciones literales sin espacios. Nunca ejecutar con trazas, mostrar el archivo, imprimir el Compose resuelto ni pasar secretos como argumentos. Desde una terminal privada se pueden cambiar solo las líneas necesarias con este comando.

```bash
cd /srv/apps/jano
set +x
umask 077
git check-ignore -q infra/.env.production && vim -Nu NONE -i NONE -n infra/.env.production
```

- `STRIPE_SECRET_KEY` usa una clave restringida Live del servidor para la auditoría. El backend conserva compatibilidad con las claves estándar y separa los prefijos de pruebas y producción. No usar la clave publicable. Ante exposición, revocar la clave anterior, revisar Workbench y usar una nueva con mínimos privilegios. Restringir por IP si hay salida fija verificada. [Gestión de claves](https://docs.stripe.com/keys-best-practices).
- `STRIPE_WEBHOOK_SECRET` debe proceder del destino Live exacto. Rotarlo por separado. El secreto de stripe listen es exclusivo del sandbox. Los GET no verifican la firma. [Secretos y firmas](https://docs.stripe.com/webhooks).
- `STRIPE_EDITION_PRICE`, `STRIPE_MEMBERSHIP_PRICE` y `STRIPE_PORTAL_CONFIG` identifican dos precios y una configuración del mismo entorno. No cambian al rotar claves.
- Mantener `JANO_STRIPE=false`, `JANO_CHECKOUT=false`, `JANO_LIVE_AUTHORIZED=false` y `JANO_TEST_CHECKOUT=false` en preparación. Guardar el fichero no recrea servicios. Para autorizar únicamente recepción y conciliación, planificar por separado el despliegue con el procesador de Stripe encendido y los otros tres indicadores en falso.

### Qué comprueba la auditoría

[La política compartida](../backend/api/src/commerce/stripe-policy.ts) define los importes, valida productos y Portal y enumera los eventos esperados. [El verificador](../backend/api/scripts/stripe-audit.ts) comprueba las lecturas e informa de incompatibilidades sin mostrar objetos de clientes, identificadores ni mensajes de error del proveedor. Para comprobar acceso a recursos financieros solicita una ventana anterior a la existencia de Stripe. Esto comprueba los permisos de listado. Todavía hay que probar expansiones y escrituras con una clave equivalente de sandbox.

En Workbench revisar los permisos para crear Customers, Checkout Sessions y sesiones del Customer Portal. Confirmar los permisos adicionales que Stripe precise para facturación, suscripciones, Stripe Tax y métodos de pago en esos flujos. No conceder acceso de escritura global, administración de claves, transferencias o reembolsos por comodidad. Los permisos de lectura de destinos y configuración fiscal sirven a la auditoría. [Claves y permisos](https://docs.stripe.com/keys).

Comparar el destino Snapshot de la cuenta propia con `https://janoarchive.com/api/commerce/stripe` y la versión del SDK instalado. Verificar los nombres incluso cuando coincidan los totales. `charge.refund.updated` cubre solo algunos métodos. Se esperan `refund.created`, `refund.updated`, `refund.failed` y `charge.refunded`. El receptor admite notificaciones adicionales de las familias compatibles. La conciliación vuelve a consultar el estado financiero antes de actualizar permisos. [Eventos de Stripe](https://docs.stripe.com/api/events/types).

El Portal debe admitir facturas, actualización de método de pago y baja al final del periodo. Desactivar los cambios de plan y las pausas de suscripción. Revisar la clasificación fiscal de cada producto y la vigencia de los registros reales con asesoría. El precio debe declarar `tax_behavior=inclusive` aunque la cuenta use un valor automático por moneda. [Precios e impuestos](https://docs.stripe.com/tax/products-prices-tax-codes-tax-behavior).

## Repetir la verificación de navegador sin credenciales

Requiere Docker local con los servicios de desarrollo de `infra` activos, el clon **aislado** `jano_commerce_qa` migrado y con las seis publicaciones de esta revisión, Chrome y el puerto 4721 libre. El clon local ya está preparado. El script inicia dos contenedores temporales conectados al clon, monta los archivos en lectura, verifica el correo de una cuenta sintética, retira esa cuenta y detiene únicamente los dos contenedores que creó. Regenera las capturas. No ejecutar sobre la base de uso habitual ni en producción.

```bash
docker compose --env-file infra/.env -f infra/docker-compose.yml build frontend
docker build -f backend/api/Dockerfile --target runtime -t jano-commerce-qa-runtime .
npm exec --package=playwright@1.66.0-alpha-2026-12-10 -- sh -c 'NODE_PATH="$(dirname "$(dirname "$(command -v playwright)")")" bash infra/scripts/test-commerce-browser.sh'
```

## Ensayo contra Stripe

Usar solo [métodos y escenarios de prueba de Stripe](https://docs.stripe.com/testing) y una cuenta JANO de QA con correo verificado. La verificación local se abre desde el fichero privado del correo de desarrollo en el contenedor. No compartir su contenido. Validar siempre que el catálogo indica sandbox y que los eventos carecen de modo real.

1. Abrir la vista previa de Dante, registrarse y regresar. Verificar el correo, elegir edición y marcar por separado las dos casillas. Cambiar de modalidad y comprobar que las casillas vuelven a quedar vacías. Enviar una compra desde Checkout, validar 3 EUR sin recurrencia y comprobar la orden, el evento, un solo justificante y el acceso a la versión exacta. Reintentar desde dos pestañas y con un segundo usuario. Verificar el rechazo de precio manipulado.
2. Probar tarjeta rechazada, autenticación adicional, vuelta sin pagar y expiración. El estado pendiente no debe dar acceso. Interrumpir y recuperar el listener, reenviar un evento y usar la conciliación administrativa. Verificar ausencia de duplicados.
3. Suscribir por 8 EUR al mes. Confirmar acceso al Atlas y derecho ilimitado. Para adelantar renovaciones usar [relojes de prueba de Billing](https://docs.stripe.com/billing/testing) con un cliente de pruebas compatible, comprobando la asociación antes de pagar. Si es un cliente de QA desechable ya creado, [vincular el reloj al cliente](https://docs.stripe.com/api/test_clocks/create) solo después de comprobar el entorno, el titular y su dedicación exclusiva a la prueba. La asociación no se puede deshacer. Avanzar al cierre más el margen de finalización de la factura, esperar a que el reloj esté listo y comprobar el evento y el derecho local antes de avanzar de nuevo. No se debe cambiar la hora de PostgreSQL. Verificar renovación con factura pagada, impago, recuperación por Portal, cancelación diferida, reactivación y vencimiento.
4. Comprobar que la compra de Dante sigue activa al vencer la suscripción. Aplicar límites en el entorno aislado, conservar las colecciones y probar altas concurrentes y bajas.
5. Con el Dashboard del sandbox tramitar devolución parcial y total, y usar un medio de prueba de disputas. Verificar el cargo, el cambio de acceso y la notificación. Confirmar que otra edición no hereda derechos. Registrar referencias de prueba y resultado de cada caso, sin claves, enlaces de recibos ni datos de tarjeta.
6. Repetir con Stripe Tax de prueba y domicilios de prueba apropiados. Confirmar impuestos, facturas, importes y costes reales del proveedor, correo y configuración de Portal. No usar la CLI como prueba de una compra real de Checkout.

## Requisitos para staging

Usar una base y archivos aislados, servidor HTTPS, valores propios de `APP_PUBLIC_URL` y `FRONTEND_ORIGIN`, `NODE_ENV=production`, `JANO_REALM=staging` y `JANO_LIVE_AUTHORIZED=false`. El SDK solo admite claves de prueba en ese entorno. No reutilizar la base local, los Price ID, el cliente del reloj o la firma de la CLI. Usar un sandbox dedicado, Portal y webhook de Workbench de ese sandbox, correo controlado y sin campañas. Mantener el simulador cerrado. El asistente local exige `development` y no se debe ejecutar en staging. No se ha aprovisionado un host de staging. No apuntar el archivo de producción al sandbox.

## Despliegue con ventas cerradas

**Exige autorización de despliegue.** Mantener los cobros cerrados hasta la autorización específica de venta.

- Preparar una versión Git revisada que incluya código y migraciones, sin backups ni secretos. Consultar el historial de migraciones del destino en modo lectura. Si no existen las dos migraciones anteriores de ediciones y simulador, revisar también su backfill y triggers antes del despliegue. No aplicar el SQL editorial independiente en un despliegue comercial.
- Documentar el impacto con el propietario del sitio. Todas las investigaciones actuales y futuras requieren compra o suscripción incluso si se cierran las ventas. Verificar los resúmenes y créditos públicos. Invalidar respuestas antiguas del catálogo y del lector en cualquier caché desplegada. No volver a una versión del servidor que exponga capítulos sin comprobar los derechos.
- Preparar `infra/.env.production` privado a partir de su ejemplo, con secretos proporcionados por el operador. Usar HTTPS, validar el proxy inverso, filtrar hosts y cabeceras reenviadas, asegurar TLS, cerrar el acceso directo a la base y API, respetar cuerpo sin transformar en webhook y excluir páginas privadas de la CDN. Dejar Stripe y Checkout apagados. No usar claves del sandbox.
- El procedimiento oficial construye las imágenes, detiene escrituras, genera y valida un respaldo coordinado de PostgreSQL y uploads y ejecuta Prisma mediante el servicio migrate. Confirmar espacio, copia externa, sumas y restauración previa en una instalación aislada. El SQL nuevo es aditivo y establece restricciones de borrado. Reservar ventana de indisponibilidad. No usar db push, reset ni eliminación de volúmenes.

Solo después de la autorización para la versión elegida, desde la raíz de la versión en el host correspondiente se usarían estas órdenes.

```bash
release=$(git rev-parse --short=12 HEAD)
bash infra/scripts/prod.sh preflight "$release"
bash infra/scripts/prod.sh deploy "$release"
bash infra/scripts/prod.sh status "$release"
bash infra/scripts/prod.sh healthcheck "$release"
```

Comprobar `/healthz`, `/api/health/ready`, `/jano?lang=es`, `/jano?lang=en`, `/robots.txt`, `/sitemap.xml`, muestra pública sin sesión y redirección de `/membership`. Confirmar `sales=false`, simulador inaccesible y ausencia de órdenes nuevas. El destino remoto de webhooks sería `https://<dominio>/api/commerce/stripe` con eventos snapshot de la cuenta y versión de API `2026-11-18.endive` del SDK `stripe@23.3.0` instalado. No crear un destino real en este ensayo.

## Incidentes y recuperación

1. Cerrar solo nuevas ventas, mantener conciliación, comprobar el Dashboard y aislar el fallo. Las reservas existentes deben expirar o cerrarse en Stripe. Cerrar la venta no cancela suscripciones existentes.
2. Alertar por `commerce_error`, `editorial_alert_failed`, eventos con retraso, fallos de firma o de entrega, discrepancias entre pagos y derechos y avisos agotados. Enviar esas señales a la monitorización operada, con acceso limitado. No incluir cuerpos de webhooks, claves, URLs de recibo ni correos. La entrega a un canal de guardia requiere configuración externa.
3. Usar `/admin/commerce` para conciliar una orden. El operador necesita ADMIN. No editar derechos a mano. Revisar nuevas proyecciones y reenvíos, pagos sin cliente conocido y órdenes sin sesión. Las devoluciones y disputas se tramitan en Stripe con su historial de acciones y acceso restringido.
4. Si el esquema es compatible y la versión anterior respeta el bloqueo premium, usar `bash infra/scripts/prod.sh rollback <release-anterior> --schema-compatible` tras autorizar el retroceso. Nunca volver al lector que abre contenidos al desactivar la demo sin cerrar antes esas rutas.
5. Si hay incompatibilidad, mantener escrituras detenidas, conservar el estado actual y recuperar la pareja database.dump y uploads.tar.gz de la misma copia en volúmenes nuevos aislados. Verificar sumas, restaurar con pg_restore --exit-on-error, permisos, historial Prisma y pruebas de lectura. Conciliar con Stripe desde la hora del respaldo y recuperar también órdenes cuyo ID falte antes de redirigir tráfico con el procedimiento aprobado. La restauración automática sobre producción está fuera de este trabajo.
