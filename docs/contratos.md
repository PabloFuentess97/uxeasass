# Contratos

El personal crea un borrador en /admin/contratos/nueva y lo envía desde el detalle.
Enviar publica el contrato en el panel del cliente; no envía un correo.
Los borradores no son accesibles desde el área cliente.

El cliente consulta /area-cliente/contratos y firma desde el detalle con su nombre
y consentimiento explícito. La autorización consulta customer_users en cada
operación, incluida la descarga; no depende de los clientes guardados en la sesión.

## Firma y almacenamiento

La numeración CON-{año UTC}-{secuencia} se reserva dentro de una transacción con
un bloqueo asesor por año. La secuencia incluye los contratos eliminados de forma
lógica. Tiene un mínimo de tres dígitos y continúa después del 999.

Enviar, firmar y rechazar bloquean la fila para evitar transiciones simultáneas.
La firma genera y sube el documento antes de confirmar los datos y los eventos.
Si falla el renderizador o MinIO, la transacción se revierte y puede reintentarse.
PostgreSQL y S3 no comparten transacción: un fallo al confirmar PostgreSQL después
de subir el documento puede dejar un objeto sin referencia, que un reintento
sobrescribe en la misma clave.

Los PDF usan los estilos de facturas y la empresa configurada en getSettings().
Se guardan en contracts/{number}.pdf y se descargan mediante una URL de cinco
minutos, con autorización previa y registro en audit_log.

La IP se obtiene con getClientIp(), igual que en el resto de la aplicación.
Una IP ausente o inválida se guarda como NULL para no introducir "unknown" en inet.
La primera consulta de cada usuario se registra como viewed; las recargas no
duplican el evento. Las demás transiciones se registran tanto en contract_events
como en audit_log.

No se firman ni envían contratos cuya fecha final ya haya pasado (UTC). No hay un
proceso programado que cambie automáticamente el estado a expired. Se conserva
la consulta de contratos enviados, firmados, rechazados y caducados. El rechazo
está disponible en el servicio de dominio, sin control en la interfaz.

## Migración y comprobaciones

Migración: drizzle/migrations/0003_skinny_george_stacy.sql.
Además de las tablas de contratos, Drizzle recoge los valores predeterminados
de empresa y correo Wyweb ya presentes en schema.ts y ausentes del snapshot previo.

Con el toolchain Node 24 del proyecto:

- pnpm db:generate
- pnpm db:migrate
- pnpm test:contracts
- pnpm test:contracts:integration
- pnpm typecheck
- pnpm build

La integración necesita PostgreSQL y MinIO configurados en .env. Usa registros
propios y elimina sus datos y PDF al terminar. Prueba permisos, numeración,
transiciones, consentimiento, auditoría, fallo de subida, firmas simultáneas,
descarga y revocación del vínculo con el cliente. Solo sustituye el contexto HTTP
de Auth.js y el marcador server-only; utiliza la base de datos, el renderizador y
el almacenamiento reales. No utiliza navegador ni Playwright.

El build utiliza Webpack para evitar el error de Turbopack al resolver las
consultas de next/font/google en este entorno. Las fuentes existentes se mantienen.
