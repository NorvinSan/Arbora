# Arbora

Arbora es una aplicación web de código abierto para crear, organizar y explorar árboles genealógicos. Ayuda a preservar la historia familiar reuniendo personas, relaciones de parentesco, biografías y acontecimientos en un espacio privado e interactivo.

## Desarrollo local

La aplicación se inicia con `pnpm dev` en http://127.0.0.1:4327 y PostgreSQL se publica solo en `127.0.0.1:55432`. Para una instalación nueva, ejecuta `pnpm db:local:setup` y `pnpm db:migrate`. En instalaciones existentes, conserva el volumen `arbora-postgres-data` al recrear el contenedor con el puerto nuevo y actualiza las URLs de `.env.local`.

Para explorar la aplicación sin registrarte, ejecuta `pnpm db:seed`. Crea una cuenta local de demostración (`demo@arbora.local`, contraseña `ArboraDemo2026!`) y un árbol ficticio con tres generaciones y retratos de ejemplo. Puedes repetir el comando sin duplicar los datos ni reemplazar fotos que hayas añadido. Si prefieres cargar el árbol en tu propia cuenta, regístrate y ejecuta `pnpm db:seed --owner-email tu-correo@ejemplo.com`.

Para ver Arbora con más contenido, ejecuta después `pnpm db:seed:family`: agrega a la cuenta demo la familia Montero Luna, también ficticia, con 36 personas, seis generaciones, fotos, documentos e historias. No modifica otros árboles y, si ya existe, no hace nada.

## Fotografías

Las fotografías JPEG, PNG y WebP (hasta 10 MB) se almacenan de forma privada en `.data/media` y sus metadatos y asociaciones se guardan en PostgreSQL. La carpeta está ignorada por Git: consérvala junto con la base de datos al reiniciar el entorno. Puedes cambiarla con `MEDIA_STORAGE_DIR` (ruta absoluta) para instalaciones con almacenamiento persistente. La lectura y la escritura requieren acceso al árbol; solo propietarios y editores pueden subir, vincular, seleccionar una foto de perfil o eliminar archivos. La interfaz de subida se encuentra en cada ficha personal.

Los retratos de la demo son fotografías ilustrativas de [Unsplash](https://unsplash.com/license), no fotografías de las personas ficticias descritas en el árbol. Sus imágenes originales están identificadas por los nombres de archivo en `scripts/demo-portraits/` y sus URLs de origen son `https://images.unsplash.com/photo-1544005313-94ddf0286df2` (Elena), `photo-1500648767791-00dcc994a43e` (Marcos), `photo-1534528741775-53994a69daeb` (Lucía), `photo-1506794778202-cad84cf45f1d` (Daniel), `photo-1524504388940-b1c1722653e1` (Sofía), `photo-1507003211169-0a1dd7228f2d` (Gabriel) y `photo-1535713875002-d1d0cf377fde` (Tomás). Los retratos de la portada (`public/landing/`) son esas mismas fotografías, recortadas y con otro tono. Las de la familia Montero Luna (`scripts/demo-portraits/family/`) también son ilustrativas y de Unsplash: `photo-1581579438747-1dc8d17bbce4` (pilar), `photo-1472099645785-5658abf4ff4e` (ignacio), `photo-1566616213894-2d4e1baee5d8` (amelia), `photo-1560250097-0b93528c311a` (alvaro), `photo-1488426862026-3ee34a7d66df` (irene), `photo-1508214751196-bcfd4ca60f91` (marina), `photo-1552058544-f2b08422138a` (teo), `photo-1547425260-76bcadfb4f2c` (hugo), `photo-1573496359142-b8d87734a5a2` (lara), `photo-1494790108377-be9c29b29330` (clara), `photo-1522075469751-3a6694fb2f61` (samuel), `photo-1531123897727-8f129e1688ce` (naomi), `photo-1487412720507-e7ab37603c6f` (julia), `photo-1492562080023-ab3db95bfbce` (diego), `photo-1517841905240-472988babdf9` (alba), `photo-1519345182560-3f2917c472ef` (bruno), `photo-1489424731084-a5d8b219a5bb` (freja), `photo-1539571696357-5a69c17a67c6` (nils), `photo-1438761681033-6461ffad8d80` (astrid), `photo-1559963110-71b394e7494d` (costa).

## Privacidad

La página `/privacy` explica qué guarda Arbora. Quien publica una copia es responsable de sus datos y debe configurar estas variables de entorno, que se leen en cada visita:

- `PRIVACY_CONTACT_EMAIL`: correo público para consultas y peticiones.
- `PRIVACY_HOSTING`: empresa y país donde se alojan los datos, si el servidor es contratado.

El correo es necesario para publicar Arbora; el servidor avisa al arrancar si falta. Al arrancar y cada hora, el servidor borra las sesiones caducadas y las direcciones IP usadas para limitar intentos. Quien administra la copia debe cumplir el resto de lo que promete la política: atender las solicitudes, renovar las copias de seguridad y borrar los registros de errores ya resueltos.

Si cambias lo que se guarda, quién lo recibe o durante cuánto tiempo, actualiza también el texto y la fecha en `src/app/privacy/page.tsx`.

## Licencia

Copyright (C) 2026 Norvin Antonio Gutiérrez Gutiérrez.

El código de Arbora se distribuye bajo la [GNU Affero General Public License, versión 3](LICENSE) (`AGPL-3.0-only`), sin ninguna garantía. Puedes usarlo, modificarlo y compartirlo; si distribuyes una versión modificada o la ofreces a otras personas a través de una red, debes poner a su disposición el código fuente completo bajo esta misma licencia. Las fotografías de `scripts/demo-portraits/` y `public/landing/` no están incluidas: conservan la [licencia de Unsplash](https://unsplash.com/license).
