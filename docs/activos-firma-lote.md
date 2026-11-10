# Activos digitales y firma en lote

Rutas:

- `/admin/activos`: filtros por cliente y tipo, subida, edición y borrado lógico.
- `/area-cliente/activos`: consulta y descarga de los activos de los clientes vinculados al usuario.
- `/api/activos/[id]/download`: descarga autenticada; `?preview=1` sirve vistas previas autorizadas.
- `/area-cliente/contratos`: panel de firma conjunta cuando hay dos o más contratos enviados.

## Almacenamiento y permisos

La migración `0012_dazzling_orphan.sql` crea `asset_kind` y `assets`, con índices por cliente y tipo. Las etiquetas se guardan como `text[]`. Las mutaciones requieren sesión staff y registran auditoría en la misma transacción. Los clientes se resuelven mediante `customer_users`, sin confiar en identificadores enviados desde el navegador.

Cada archivo admite hasta 10 MB, dejando margen para los campos multipart dentro del límite existente de 12 MB. Las claves de MinIO incluyen UUID. Si falla la transacción de alta, se intenta retirar el archivo subido. El borrado es lógico y conserva el objeto. Las descargas y vistas previas usan URLs firmadas de 300 segundos y respuestas de redirección sin caché. Las vistas previas admiten PNG, JPEG, WebP, GIF y AVIF; otros formatos, incluido SVG, se descargan como adjunto.

## Firma conjunta

`signContractsBatch` valida con Zod, elimina IDs duplicados y llama a `signContract` secuencialmente. Cada contrato conserva su transacción, comprobación de pertenencia y vigencia, bloqueo, PDF y evento `signed`. Un fallo no revierte las firmas anteriores; devuelve `{ signed, failed, failures }` con errores en español. El diálogo exige nombre y consentimiento, ofrece enlaces para revisar cada contrato y presenta el resultado. La acción vuelve a validar el consentimiento, obtiene la IP con el helper existente y revalida los listados y detalles de cliente y admin.

## Verificación

Con PostgreSQL y MinIO configurados en `.env`:

```sh
pnpm db:generate
pnpm db:migrate
pnpm typecheck
pnpm exec tsx --test tests/assets-batch.integration.test.ts tests/contracts.test.ts
```

El test de integración utiliza servicios reales y sustituye únicamente la sesión HTTP y el marcador `server-only`, siguiendo los hooks existentes. Crea y limpia sus propios registros y objetos. Cubre contenido subido, listado, edición, aislamiento entre clientes, permisos de escritura, borrado lógico, auditoría, TTL, firma múltiple, pertenencia, caducidad, validación, fallos parciales y PDF firmado.
