# Base VERI*FACTU

Implementación inicial de SHA-256 encadenado, QR y leyenda para el proveedor propio.
No constituye una declaración de conformidad con RD 1007/2023 ni una conexión con AEAT.
Según el calendario aportado para esta tarea: 01/01/2027 sociedades y 01/07/2027
restantes obligados. Revalidar calendario, alcance y especificaciones oficiales antes de producción.
Base preparada. Obligatorio desde 2027; la spec definitiva de AEAT puede requerir revalidación.

## Activación y almacenamiento

En `/admin/ajustes`, pestaña facturación: activar VERI*FACTU y elegir modalidad.
Desactivado por defecto; ambas modalidades generan la misma base local al activar.
El emisor debe tener NIF configurado. No se modifican facturas históricas.
Migración: `0007_concerned_champions.sql` (tres columnas nullable en invoices,
booleano y modalidad con valores predeterminados en settings).

La emisión bloquea la fila singleton de ajustes y la factura dentro de una transacción.
Reserva número y persiste fecha, estado, huella, huella anterior y URL antes del PDF.
Dos emisiones de la misma factura no reservan dos números; el segundo intento falla.
La cadena es global al emisor de esta instalación, incluso entre series. Conserva
los eslabones de facturas pagadas, vencidas y anuladas y continúa al reactivar la opción.
Se busca la punta no referenciada por otro registro, ordenada por fecha de expedición;
esto resuelve la precisión de día de issuedAt sin depender del orden de creación de borradores.
No editar manualmente las huellas ni compartir esta cadena entre emisores diferentes.

## Formato local v1

SHA-256 UTF-8 de JSON.stringify de la tupla ordenada:
`["wyweb-verifactu-v1", companyCif, series, number, issuedAt, totalCents, prevHash || ""]`.
Fecha YYYY-MM-DD persistida, importe entero en céntimos, huella hexadecimal minúscula.
Este formato es determinista y evita colisiones por separadores; no implementa la
cadena canónica oficial AEAT. El NIF forma parte del cálculo pero no se congela en
una columna fiscal independiente: el archivo fiscal definitivo requerirá una instantánea del emisor.

QR PNG con margen de cuatro módulos y corrección M, a 35 × 35 mm en el PDF.
URL fija HTTPS `https://wyweb.floxio.org/api/verifactu/verificar`:
- `n`: JSON de `[series, number]`, codificado con URLSearchParams. El número del repo ya contiene serie.
- `h`: huella completa.
- `t`: total en céntimos.
- `f`: fecha YYYY-MM-DD.

GET público, sin sesión: valida parámetros y compara todos los campos contra BD;
400 si son inválidos, 404 si no coinciden, 200 si coinciden. No devuelve identidad,
direcciones, líneas ni identificadores internos. Respuesta sin caché. La URL/huella
funciona como dato de cotejo compartido por el QR; no es un mecanismo de autorización.
La coincidencia local no verifica toda la cadena ni acredita presentación fiscal;
una factura anulada puede coincidir con su registro conservado.

El PDF usa VERI*FACTU o NO VERI*FACTU según la modalidad y declara el cotejo local
pendiente de validación AEAT. No afirma «Factura verificable en la sede electrónica
de la AEAT» porque aún no hay envío. La regeneración utiliza los ajustes vigentes;
si se desactiva la opción se oculta el bloque. Los datos de huella/QR no se recalculan.
Como en el flujo existente, un fallo de MinIO/PDF no revierte la emisión; se puede
regenerar después. El PDF existente no se actualiza al cambiar ajustes.

## Pendiente para conformidad completa

Revalidar normativa y especificación oficial vigente: registros de alta/anulación y
rectificativas, campos fiscales completos e instantáneas inmutables, serialización
oficial y encadenamiento, fecha/hora y zona, XML/XSD, URL y parámetros oficiales del
QR y leyendas legalmente aplicables. Implementar envío autenticado AEAT con certificados,
respuestas, reintentos e idempotencia en modalidad VERI*FACTU. Para NO VERI*FACTU,
resolver firma, registro de eventos y conservación/exportación según requisitos.
Añadir garantías de integridad, inalterabilidad, trazabilidad, conservación y auditoría,
recuperación ante fallos, declaración responsable y validación de extremo a extremo
contra el entorno AEAT. Esta base no cubre esos requisitos por seleccionar modalidad.

## Comprobación

`pnpm exec tsx --test tests/verifactu.test.ts`: determinismo con vector conocido,
sensibilidad de campos y huella anterior, URL determinista y codificación de parámetros.
`pnpm typecheck` y ESLint sobre archivos afectados. Sin navegador/Playwright.

Comprobación adicional realizada: renderizado real de ambos PDFs con QR PNG,
consulta de punta en PostgreSQL y respuestas 400/404 del endpoint, sin navegador.
