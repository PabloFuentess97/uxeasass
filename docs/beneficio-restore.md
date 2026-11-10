# Beneficio y restauración de backups

## Beneficio: /admin/beneficio

Accesible a staff_admin y staff_agent, desde Operaciones → Beneficio.
`src/lib/finance/profit-loss.ts` expone `getProfitLoss(months = 12)` y
`getPnlSummary()`. Usa rangos de fechas mensuales UTC y una lectura consistente
(repeatable read) mediante Drizzle. Los meses sin actividad se rellenan con cero.

Los importes se devuelven en céntimos y el margen como razón (0.25 = 25 %).
Ingresos: facturas issued, paid y overdue según issued_at. Gastos: compras no
borradas según issue_date, tanto pendientes como pagadas. Se usan los totales
con IVA y retenciones solicitados; el panel no representa tesorería ni un
resultado contable sin impuestos. El IVA usa los mismos filtros.
Las suscripciones no se suman aparte: solo cuentan sus facturas de compra,
para evitar duplicar gastos. El desglose de categorías corresponde al mes actual.

## Restauración: /admin/backups

Solo staff_admin. Cada dump tiene un botón Restaurar con dos pasos:
escribir exactamente RESTAURAR y confirmar definitivamente. La acción vuelve
a validar ambos datos y rechaza llamadas sin confirmación. Los únicos archivos
permitidos son nombres simples .dump existentes, no vacíos, regulares y sin
enlaces simbólicos dentro de /home/hermes/backups/wyweb.

Se restaura también minio-<misma fecha>.tar.gz si existe; el diálogo avisa cuando
no hay pareja y se conserva MinIO. El script admite un tar opcional:

```sh
bash scripts/restore-backup.sh /home/hermes/backups/wyweb/postgres-FECHA.dump \
  /home/hermes/backups/wyweb/minio-FECHA.tar.gz
```

No ejecutar este comando como prueba. Para una restauración real, detener las
escrituras de la aplicación y de MinIO durante la ventana de mantenimiento;
la copia de objetos y PostgreSQL no constituye una transacción conjunta.
El usuario del proceso necesita herramientas PostgreSQL, bash, flock, timeout,
Python 3, acceso al .env y permisos sobre backups y /srv/minio/data.

Antes de modificar los datos, el script valida el dump y todos los miembros del
tar (solo archivos/directorios bajo data/, sin enlaces ni traversal). Ejecuta
backup.sh --pre-restore, que debe completar PostgreSQL y MinIO; si falla, aborta.
Estas copias se llaman postgres-pre-restore-<fecha>.dump y
minio-pre-restore-<fecha>.tar.gz. No se aplica retención durante ese paso.
La retención habitual de 14 días sigue aplicando en backups posteriores.

PostgreSQL se restaura con --clean --if-exists --no-owner, --exit-on-error y
--single-transaction. MinIO se extrae sobre /srv/minio/data, conservando los
archivos que no figuran en el tar. Las contraseñas se cargan desde DATABASE_URL
del .env y se pasan mediante PGPASSWORD, sin incluirlas en argumentos ni logs.
Un bloqueo evita dos restores simultáneos. El límite de la acción es 600 segundos;
el proceso timeout termina el grupo de subprocesos a los 590 segundos.

Log: /home/hermes/backups/wyweb/restore.log. Si falla MinIO tras restaurar la
base de datos, no hay rollback automático conjunto: revisar el log y usar la
pareja pre-restore para recuperar ambos recursos. La acción invalida el layout
/admin tras completar la restauración.

## Verificación sin modificar datos

```sh
pnpm exec tsx --test tests/profit-loss.test.ts tests/restore-backup.test.ts
pnpm exec tsc --noEmit
bash -n scripts/backup.sh scripts/backup-db-env.sh scripts/restore-backup.sh
```

Sin migraciones.
