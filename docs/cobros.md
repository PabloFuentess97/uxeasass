# Email y cobros

## Activación

1. Crear cuenta Resend. Añadir y verificar el dominio remitente (`wyweb.net` o un subdominio propio), publicando los registros DNS que indique Resend (SPF/DKIM; se recomienda DMARC). Crear una API key con permiso de envío para ese dominio.
2. Crear/activar la cuenta Stripe, completar los datos de negocio y cuenta bancaria para recibir fondos. Probar primero con claves de test; en producción utilizar las claves del modo live.
3. Configurar en `.env` del servidor:

```dotenv
RESEND_API_KEY=re_...
EMAIL_FROM="Wyweb <noreply@wyweb.net>"
STRIPE_SECRET_KEY=sk_live_...
STRIPE_WEBHOOK_SECRET=whsec_...
NEXT_PUBLIC_APP_URL=https://tu-dominio-publico
BILLING_PROVIDER=self-built
```

`EMAIL_FROM` debe pertenecer al dominio verificado en Resend. No se necesita clave pública Stripe ni alojar formularios de tarjeta: el pago ocurre en Checkout. Nunca se guardan datos de tarjeta.

4. Registrar en Stripe un endpoint HTTPS `POST https://tu-dominio-publico/api/webhooks/stripe` suscrito a `checkout.session.completed`. Copiar el secreto de firma de **ese endpoint y ese modo** en `STRIPE_WEBHOOK_SECRET`. En local se puede usar Stripe CLI con `stripe listen --forward-to localhost:3000/api/webhooks/stripe`; usar su secreto temporal y claves de test.
5. Aplicar `pnpm db:migrate` al desplegar y reiniciar la aplicación para cargar las variables. Esta entrega ya ha aplicado la migración a la BD del workspace. Los indicadores de `/admin/ajustes` muestran presencia de claves, no verifican su validez ni el dominio.
6. Para PDF descargable configurar las variables S3/MinIO existentes (`S3_ENDPOINT`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `S3_PUBLIC_URL`). El email usa `pdfStorageKey` para generar un enlace firmado de 7 días. Si no hay PDF o no se puede firmar, enlaza a `/api/facturas/{id}/pdf`, que requiere sesión y permisos y permite regenerarlo. No se adjunta el PDF.

Sin claves Resend/Stripe, las operaciones principales siguen funcionando en producción: no hay email real ni URL de pago. Los emails se intentan tras confirmar la transacción, con errores capturados y un log genérico sin payloads ni secretos. No hay cola de reenvío: un fallo de email requiere gestión posterior. La emisión recurrente reutiliza `issue`, por lo que no duplica avisos; los borradores recurrentes no envían email.

## Rutas y comportamiento

- `POST /api/webhooks/stripe`: cuerpo crudo y verificación de firma; 503 sin configuración, 400 con firma inválida, 200 si termina correctamente o el evento no aplica. Devuelve 500 ante fallo de persistencia para que Stripe reintente y no se pierda el pago.
- Checkout vuelve a `/area-cliente/facturas`; la vuelta por `success_url` no marca la factura pagada. Solo el webhook firmado o la acción administrativa lo hacen.
- Se valida que sesión, moneda EUR e importe correspondan a la factura. Se guardan URL, ID de sesión, ID de PaymentIntent y método `stripe:card`. El bloqueo de fila hace idempotente la transición y evita duplicar auditoría y recibos, incluso con eventos concurrentes o pago manual anterior.
- `GET /api/cron/recurring-invoices` existente requiere `Authorization: Bearer CRON_SECRET`. Habilitar recurrentes y autoemisión en ajustes y programar una llamada diaria si se desean facturas recurrentes emitidas automáticamente.
- `/area-cliente/presupuestos` y `/area-cliente/contratos`: enlaces de los avisos respectivos. El destinatario es `customers.emailBilling`.

Los enlaces Checkout caducan (normalmente 24 horas); esta fase los crea únicamente al emitir. No hay regeneración automática ni aplicación retroactiva a facturas ya emitidas. Si caduca, hace falta un flujo posterior de reemisión de enlace; no volver a emitir la factura fiscal. Tampoco se cancela la sesión al registrar pago manual o anular: gestionar esa sesión desde Stripe para evitar cobros posteriores. Una sesión pagada de una factura anulada requiere conciliación manual; el webhook no revierte la anulación.

## Recordatorios y renovaciones

`notifyInvoice(invoiceId, 'reminder')` deja listo el envío best effort con la plantilla `payment-reminder`. No hay cron nuevo ni frecuencia de recordatorio definida: antes de automatizarlo, seleccionar facturas emitidas/vencidas con vencimiento anterior a hoy y registrar una clave de deduplicación por factura y periodo en una tabla de notificaciones. No enviar borradores, anuladas ni pagadas.

La tabla actual `subscriptions` representa **gastos de proveedores**, con `supplierId`, coste y próxima fecha; no tiene cliente destinatario ni responsable de renovación. Se deja preparada `RenewalNoticeEmail` y no se envía a un proveedor como si fuera un cliente. Gancho previsto: tarea diaria, seleccionar suscripciones activas no eliminadas con renovación dentro de 7 días; resolver un responsable de compras explícito (nuevo ajuste o relación de usuario), renderizar la plantilla con nombre/coste/fecha y enviar dentro de `bestEffort`. Añadir deduplicación por `(subscriptionId, nextBillingAt, recipient)` antes de activar. Para cuotas a clientes, el destinatario sí existe en `services.customerId`, pero se debe acordar primero plazo de preaviso y deduplicación.

## Fase 2: domiciliación SEPA (no implementada)

SEPA requiere mandatos y confirmación asíncrona; no se implementa parcialmente ni se marca una factura pagada al crear un PaymentIntent.

1. Migración: `customers.stripeCustomerId` único, `stripeSepaPaymentMethodId`, `stripeSepaMandateId`, estado y fecha de consentimiento. Tabla de intentos de cobro por factura, con ID Stripe único, estado, error seguro y timestamps. No guardar IBAN completo ni datos bancarios locales.
2. Acción autenticada de cliente administrador para «Configurar domiciliación»: comprobar sesión y pertenencia mediante `customerUsers`, sin aceptar un `customerId` ajeno. Crear/reutilizar Stripe Customer con idempotency key por cliente y Checkout `mode: setup`, moneda EUR y filtro SEPA. Metadata de cliente en sesión/SetupIntent. Retorno al panel solo informativo.
3. Webhooks firmados `checkout.session.completed` en modo setup y `setup_intent.succeeded`: consultar Stripe, validar Customer y metadata, guardar PaymentMethod y mandato solo tras setup confirmado. Registrar auditoría. Dar soporte a revocación y sustitución, sin exponer IDs a otros clientes.
4. En recurrentes, después de emitir y confirmar la factura, crear PaymentIntent EUR por su total con Customer, PaymentMethod, `off_session: true`, `confirm: true`, metadata de factura e idempotency key por factura/intento. Persistir el intento antes del envío para poder recuperarlo. Respetar preaviso y consentimiento del mandato. No mantener bloqueos de BD durante llamadas a Stripe.
5. Manejar `payment_intent.processing`, `payment_intent.succeeded`, `payment_intent.payment_failed`, cancelaciones y disputas. Solo `succeeded`, con validación de importe/moneda/Customer, llama al mismo `markInvoicePaid`. Extender su validación para aceptar el intento SEPA persistido en lugar de exigir Checkout. Deduplicar mediante IDs únicos y bloqueo de factura. Si está pendiente, desactivar Checkout para evitar doble cobro; si falla, permitir recuperación controlada y avisar best effort.
6. Pruebas con mandatos y cuentas SEPA de test: éxito diferido, rechazo, revocación, eventos fuera de orden, reintento concurrente, factura anulada, pago manual concurrente y conciliación. Activar mediante bandera una vez superadas.

## Validación

```sh
pnpm exec tsx --test tests/stripe-noop.test.ts tests/stripe-signature.test.ts tests/email-payments.integration.test.ts
pnpm typecheck
```

La prueba de integración utiliza `DATABASE_URL`, crea y limpia cliente/factura/auditoría de prueba. Consume un número de factura real del contador; ejecutarla en una BD de desarrollo. Sustituye Resend por un fallo controlado y no llama a Stripe ni a S3.

SDK instalado: `stripe@23.1.0`. Se usa `allowed_payment_method_types`, conforme a los tipos del SDK y la [migración oficial de Stripe](https://support.stripe.com/questions/fix-the-payment-method-types-error).
