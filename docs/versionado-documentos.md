# Versionado de documentos

Los contratos y presupuestos nuevos registran la versión 1 al crear el borrador. Cada guardado posterior registra una nueva versión, incluso si no cambia el contenido. La edición requiere sesión staff y estado `draft`; cliente y número de documento se conservan.

Rutas de edición:

- `/admin/contratos/[id]/editar`
- `/admin/presupuestos/[id]/editar`

Los detalles administrativos incluyen un historial desplegable de solo lectura con número, fecha UTC, autor, campos modificados y snapshot completo. Los servicios de historial requieren rol staff.

El bloqueo de fila del documento serializa las ediciones, el envío y el cálculo `max + 1`. La sustitución de líneas, la nueva versión y los eventos de auditoría se confirman en una misma transacción. Se comprueba que los servicios vinculados pertenecen al cliente y se invalida la referencia al PDF al editar.

Los contratos no tienen impuestos por línea: sus snapshots usan `vatRate: null` e `irpfRate: null`. Los presupuestos no tienen fecha inicial: usan `validFrom: null`. Las cantidades y tipos impositivos se guardan como números; los precios, en céntimos. También se conserva `serviceId` para identificar cambios en la vinculación.

Para documentos previos sin historial, la primera edición registra el contenido previo como versión inicial y el nuevo contenido como versión 2. El autor de esa versión inicial es quien realiza la edición; su fecha corresponde al registro, no a la creación histórica. No se reconstruyen ediciones anteriores.

Migración: `0010_crazy_tinkerer.sql`, generada con `pnpm db:generate` y aplicada con `pnpm db:migrate`. Incluye índice de entidad, índice único de numeración, FK al autor y restricción del tipo de documento.

Pruebas unitarias con un adaptador de datos en memoria, ejecutando los servicios reales y sustituyendo la sesión y la base de datos:

```sh
pnpm exec tsx --test tests/document-versions.test.ts tests/contracts.test.ts tests/quotes.test.ts
```

Cubren versión inicial, numeración sucesiva, snapshots inmutables, fechas, condiciones, líneas e impuestos, rechazo de edición tras enviar, auditoría, restricción staff y rollback ante fallo al insertar la versión. Estas pruebas no sustituyen una prueba de concurrencia en PostgreSQL.
