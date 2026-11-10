# Credenciales cifradas

Rutas: `/admin/credenciales`, `/admin/credenciales/nuevo`, `/admin/credenciales/[id]` y `/area-cliente/credenciales`.

Configurar `APP_ENCRYPTION_KEY` con 64 caracteres hexadecimales (32 bytes aleatorios). Se usa directamente como clave AES-256-GCM. No se almacena en PostgreSQL: conservarla separada de las copias de la BD, en el gestor de secretos del despliegue. Perderla impide recuperar las credenciales; cambiarla exige recifrar los registros con la clave anterior. La aplicación falla cerrada al cifrar o descifrar sin una clave válida.

Formato de almacenamiento: base64 de IV aleatorio de 12 bytes, etiqueta de autenticación de 16 bytes y ciphertext. El IV cambia en cada cifrado.

Los metadatos (incluidas notas) se guardan en claro. Introducir contraseñas y tokens exclusivamente en Secreto. Toda credencial requiere un cliente; para servicios internos, usar la ficha de cliente de la agencia.

El servicio verifica sesión, usuario activo y rol actual en BD. Staff puede gestionar y revelar todas las credenciales. Clientes solo pueden listar y revelar credenciales visibles de sus clientes vinculados mediante customer_users. Los listados usan una proyección explícita sin secreto ni ciphertext. La auditoría y las escrituras son transaccionales; la revelación no retorna el secreto si falla la auditoría. Ninguna auditoría contiene secretos ni ciphertext.

El diálogo se carga bajo demanda mediante server action, sin secretos en el HTML inicial. Al cerrar, cambiar de pestaña o tras 60 segundos se limpia el estado. Copiar escribe en el portapapeles del dispositivo; su contenido persiste según el sistema del usuario.

Pruebas (Node 24 y PostgreSQL configurado en `.env`): `pnpm exec tsx --test tests/credentials.test.ts`. Usan datos aislados y los eliminan al finalizar; reutilizan los fixtures de sesión existentes del repositorio.
