# Presupuestos

Rutas:

- `/admin/presupuestos`: listado con cliente, estado, total y fechas.
- `/admin/presupuestos/nueva`: creación de borradores con líneas dinámicas, IVA e IRPF.
- `/admin/presupuestos/[id]`: detalle, PDF, historial, envío y conversión a factura.
- `/area-cliente/presupuestos` y `/area-cliente/presupuestos/[id]`: consulta y respuesta.
- `/api/presupuestos/[id]/pdf`: descarga autenticada mediante URL S3 de cinco minutos.

## Datos y permisos

La migración `0004_strong_big_bertha.sql` añade `quote_status`, `quotes`, `quote_items`
y `quote_events`, claves foráneas e índices. La numeración `PRE-{año}-{secuencia}`
se reserva con un bloqueo asesor transaccional independiente del de contratos.

El servicio comprueba la sesión y el rol, y verifica la pertenencia actual en
`customer_users` para cada consulta o respuesta del cliente. Los borradores son
visibles al cliente, tal como se ha solicitado. Las acciones y sus datos de auditoría
se guardan juntos en `quote_events` y `audit_log`. La primera consulta de cada
cliente queda registrada una sola vez.

La aceptación y el rechazo bloquean la fila para evitar respuestas simultáneas.
La validez incluye el día indicado y se evalúa en UTC, igual que en contratos.
Un presupuesto enviado vencido no puede aceptarse; la pantalla informa de ello.
No se introduce un proceso programado para cambiar automáticamente el estado a
`expired`, siguiendo el comportamiento de contratos.

## Importes, facturación y PDF

Los precios se guardan en céntimos y cada línea admite cantidad, IVA e IRPF con
dos decimales. Base, IVA e IRPF se redondean por línea como en facturación.

La conversión utiliza `createSelfBuiltProvider(tx).createDraft`. La transacción
compartida contiene la factura, sus líneas, la referencia `invoiceId` y la auditoría.
El bloqueo del presupuesto impide convertirlo dos veces. Se crea un borrador;
la emisión sigue el flujo habitual de facturas. El cliente ve una nota mientras
la factura está en preparación y un enlace cuando se emite.

El PDF reutiliza los estilos de facturas y los datos de `getSettings()`, sin firma.
Se genera al descargarlo por primera vez, se guarda en `quotes/{number}.pdf` y se
reutiliza. Incluye el contenido de la oferta y su validez, que no cambian al enviarla
o aceptarla. Sin configuración S3/MinIO se devuelve un error claro.

## Comprobaciones

```sh
pnpm typecheck
pnpm exec tsx --test tests/quotes.test.ts
QUOTES_INTEGRATION=1 pnpm exec tsx --test tests/quotes.integration.test.ts
pnpm test:contracts
```

La integración usa PostgreSQL y, cuando está configurado, MinIO reales; sustituye
solo la sesión HTTP y el marcador `server-only` mediante los fixtures existentes.
Comprueba aislamiento de clientes, borradores, fechas vencidas, concurrencia,
conversión, importes, auditoría, PDF y borrado en cascada. Limpia sus propios datos.
