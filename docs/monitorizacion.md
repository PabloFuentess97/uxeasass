# Monitorización de sitios

Rutas de administración (requieren sesión `staff_*`):

- `/admin/monitorizacion`: listado con estado, latencia y caducidades.
- `/admin/monitorizacion/nuevo`: alta de sitio y cliente.
- `/admin/monitorizacion/[id]`: edición, activación/pausa, comprobación manual, eliminación lógica, últimas 50 comprobaciones y últimas 50 alertas.

Configurar un cron externo que invoque `GET /api/cron/monitor?scope=uptime` cada minuto y `GET /api/cron/monitor?scope=ssl` diariamente, con cabecera `Authorization: Bearer <CRON_SECRET>`. Sin `scope` ejecuta ambos. El endpoint no programa las ejecuciones. Falta de secreto: 503; token incorrecto: 401; scope incorrecto: 400.

El uptime respeta el intervalo por sitio (1–1440 minutos); la acción manual fuerza la comprobación de sitios activos. Los sitios pausados o eliminados no se procesan. HEAD pasa a GET con 405/501, sigue como máximo cinco redirecciones y considera disponible un HTTP menor que 500. Cada comprobación HTTP completa tiene un límite de diez segundos. TLS también tiene un límite de diez segundos, incluyendo la conexión.

El dominio y su caducidad se introducen manualmente; no se consulta RDAP. La fecha del certificado se obtiene mediante TLS en el puerto 443 del host de la URL HTTPS. Se permite leer certificados caducados; la comprobación HTTP mantiene la validación TLS. Si TLS falla, se conserva la última fecha conocida.

Las alertas se guardan en la base de datos y se muestran en el detalle (sin envío de correo). Se avisa a 30 días y se considera crítico a partir de 7 días, incluyendo certificados/dominios ya caducados. Las fechas se comparan por día UTC. El primer fallo desde estado desconocido también genera alerta.

Un bloqueo transaccional por sitio serializa cron y comprobaciones manuales. No se inserta otra alerta del mismo tipo si existe una pendiente o una creada durante el mismo día UTC, aunque se haya reconocido. Una alerta pendiente escala de aviso a crítica sin duplicarse. Las transiciones resuelven la alerta opuesta y una renovación fuera del umbral resuelve su aviso de caducidad. Reconocer una alerta no cambia el estado del sitio.

El resumen `{ ran, sitesChecked, down, alerts }` cuenta sitios comprobados, caídas observadas en uptime y alertas nuevas. Al ejecutar ambos ámbitos, cada sitio cuenta una vez. Las ejecuciones son secuenciales; dimensionar el periodo del cron y los límites del servidor según el número de sitios. El historial se conserva al eliminar lógicamente un sitio.

Migración: `0006_lively_korvac.sql` (enum y tres tablas con índices).

Pruebas sin conexiones externas:

```sh
pnpm exec tsx --test tests/monitoring.test.ts
pnpm typecheck
```
