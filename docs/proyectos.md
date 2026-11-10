# Proyectos e hitos

El personal (`staff_admin` y `staff_agent`) gestiona proyectos en `/admin/proyectos`, crea en `/admin/proyectos/nuevo` y edita proyectos e hitos en `/admin/proyectos/[id]`. Los formularios de edición se despliegan dentro del detalle.

Los clientes (`client_admin` y `client_user`) consultan `/area-cliente/proyectos` y `/area-cliente/proyectos/[id]`. Cada consulta verifica las membresías actuales de `customer_users`; admite usuarios vinculados a varios clientes. Se muestran todos los estados, incluidos proyectos cancelados y completados. Un identificador ajeno, eliminado o inválido devuelve 404 en el detalle.

El progreso es el porcentaje redondeado de hitos completados sobre el total, o 0 si no hay hitos. El estado del proyecto es independiente. Los hitos se ordenan por `sortOrder`, fecha de creación e identificador. Al completar un hito se asigna `completedAt`; editarlo sin cambiar ese estado conserva la fecha. Reabrirlo la limpia y volver a completarlo asigna una nueva fecha.

Los proyectos se eliminan lógicamente; sus hitos se conservan y dejan de ser accesibles desde las vistas. Los hitos se eliminan físicamente. La eliminación física de un proyecto en la base de datos elimina sus hitos en cascada.

Las escrituras se validan con Zod en las acciones y en el servicio. Las acciones verifican el rol del personal y aportan el actor y la IP válida de las cabeceras disponibles. Las mutaciones de proyectos y sus registros de auditoría son transaccionales. Los cambios de estado de hitos se auditan; las mutaciones de hitos bloquean el proyecto padre para evitar cambios concurrentes con su eliminación lógica. El módulo de servicio es exclusivo de servidor; sus funciones de escritura deben invocarse desde un punto que compruebe el rol, como las acciones incluidas.

Migración: `drizzle/migrations/0009_perpetual_drax.sql`, generada con `pnpm db:generate` y aplicada con `pnpm db:migrate`.

Pruebas unitarias: `pnpm exec tsx --test tests/projects.test.ts`.
