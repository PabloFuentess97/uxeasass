# Facturas recurrentes automáticas

Activar en `/admin/ajustes?tab=facturacion`. Ambas opciones están desactivadas inicialmente.
El botón «Generar facturas recurrentes ahora» requiere `staff_admin`, respeta la activación y comparte la lógica del cron.

El cron del VPS debe llamar al endpoint diariamente (solo documentación; no se instala):

```cron
# diario a las 04:05 (tras el backup de 03:00)
5 4 * * * curl -s -H "Authorization: Bearer $CRON_SECRET" https://wyweb.floxio.org/api/cron/recurring-invoices
```

Exportar `CRON_SECRET` en el entorno del cron y configurar el mismo secreto en la aplicación.
Se usa la fecha UTC del servidor. Solo se consideran servicios activos con cuota no nula (incluido cero).
Sin próxima fecha se inicializa a un mes desde `startedAt` o desde hoy, sin generar aún.
Los meses se suman desde la fecha programada, ajustando al último día si es necesario.
Un servicio atrasado recupera como máximo una cuota al día hasta ponerse al corriente.
El IVA es el predeterminado de ajustes; cada línea conserva `serviceId`.

El borrador, el avance y `invoice.recurring_generated` se confirman en una transacción
con bloqueo por servicio. La auditoría impide repetir generación el mismo día, incluso
con fechas atrasadas y ejecuciones concurrentes. Las inicializaciones y servicios sin
vencimiento se cuentan como `skipped`.
La emisión se realiza después de confirmar: si falla, se conserva el borrador para
emitir manualmente desde Facturas, sin duplicar la cuota en reintentos. Los fallos se
registran en servidor; `generated - issued` indica los borradores pendientes cuando
la emisión automática está activada. El cron usa actor de sistema (`null`).

Requiere `BILLING_PROVIDER=self-built`. En modo sin proveedor devuelve 503.
Respuesta desactivada: `{ ran: false, reason: 'disabled' }`.
Respuesta activa: `{ ran: true, generated: N, issued: M, skipped: K }`.

Tests: `pnpm exec tsx --test tests/recurring-invoices.test.ts`.
