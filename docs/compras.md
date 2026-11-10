# Compras y proveedores

Rutas para `staff_admin` y `staff_agent`:

- `/admin/compras`: resumen por mes de emisión, desglose por categoría y renovaciones en los siguientes 30 días (incluye hoy y el último día).
- `/admin/compras/proveedores`: alta, edición y borrado lógico de proveedores. CIF/NIF/NIE español opcional, normalizado y con control de validez. El CIF sigue siendo único tras el borrado lógico.
- `/admin/compras/facturas`: facturas recibidas, filtros por proveedor, categoría, estado y mes. PDF opcional.
- `/admin/compras/suscripciones`: costes recurrentes, filtros por proveedor, categoría, estado y mes de renovación.
- `/admin/compras/facturas/[id]/pdf`: descarga autenticada con redirección a URL S3 firmada durante cinco minutos.

En las listas, `?new=1` abre el alta y `?edit=<uuid>` abre la edición. Los formularios introducen euros con dos decimales; el servidor los convierte exactamente a céntimos. Las columnas monetarias son `bigint` PostgreSQL con modo `number`, siguiendo facturación existente, restringidas a enteros seguros por Zod.

El total se calcula siempre como base + IVA − IRPF. Los importes de IVA e IRPF se introducen como aparecen en la factura para respetar redondeos del proveedor; los porcentajes son informativos. Si el servicio recibe un total explícito, comprueba que coincide. Una factura pagada conserva su fecha de pago al editar y la elimina al pasar a pendiente.

Las suscripciones generan avisos visibles en el resumen. No generan facturas ni correos automáticamente y no se suman al gasto para evitar duplicidades. El resumen incluye facturas pendientes y pagadas, según emisión, y excluye borradas. El borrado de un proveedor conserva las facturas y suscripciones históricas; para guardar nuevos cambios en esos registros hay que seleccionar un proveedor activo.

El servicio `src/lib/purchases/service.ts` verifica permisos también en lecturas, mantiene auditoría en la misma transacción que cada escritura y valida proveedores activos. No acepta claves S3 del formulario. Los PDF se suben desde una acción de servidor con claves aleatorias `purchases/<uuid>.pdf`, validación de MIME, cabecera `%PDF-` y límite de 10 MiB. Se permite un cuerpo de acción de 12 MB para el multipart. Si falla el guardado se intenta retirar la subida nueva; los PDF sustituidos se conservan en almacenamiento para no romper descargas previas.

Migración: `0011_nifty_human_torch.sql`, generada y aplicada con `pnpm db:generate` y `pnpm db:migrate`.

Pruebas: `pnpm exec tsx --test tests/purchases.test.ts`.
