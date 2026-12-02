# UNILOOP

Plataforma web de intercambio de artículos entre estudiantes de la **UNAH**.
Node.js + Express + SQLite (better-sqlite3) en el backend; HTML, CSS y JavaScript en el frontend.

## Requisitos
- [Node.js 18 o superior](https://nodejs.org) (recomendado: versión LTS).

## Instalación y ejecución (desde Visual Studio Code)
1. Descomprime el proyecto y ábrelo con **Archivo → Abrir carpeta…**
2. Abre la terminal integrada (**Ver → Terminal**) y ejecuta:
   ```bash
   npm install
   npm start
   ```
3. Abre en el navegador: **http://localhost:3000**
4. Panel administrativo (independiente): **http://localhost:3000/admin.html**

Para desarrollo con recarga automática: `npm run dev`.
La base de datos (`database/uniloop.db`) se crea sola la primera vez que inicia el servidor.

## Cuenta administradora
Se crea al primer arranque con los datos de `.env`:
- Correo: `admin@unah.hn`
- Contraseña: `Admin12345!`

**Cámbiala en `.env` antes de usar la app con otras personas** (solo aplica la primera vez; si ya existe la base de datos, borra `database/uniloop.db` o cambia la contraseña directamente). Cambia también `SESSION_SECRET`.

## Flujo de uso
1. **Registrarse** con correo `@unah.hn` o `@unah.edu.hn` → 2. **Iniciar sesión** → 3. Navegar por: **Explorar**, **Publicar**, **Mis publicaciones**, **Propuestas**, **Chats**, **Notificaciones** y **Mi perfil**. Cada sección es una pantalla separada.

## Funcionalidades
- Registro con validación de dominio institucional, correo único, confirmación de contraseña y contraseñas cifradas con bcrypt (`bcryptjs`, algoritmo bcrypt sin compilación nativa).
- Login/logout, sesiones persistentes en SQLite (cookie `httpOnly`, `sameSite`), rutas privadas protegidas, límite de intentos de acceso.
- Explorar: tarjetas con foto, categoría, estado, artículo deseado, sede, propietario y disponibilidad; búsqueda por nombre, descripción y artículo deseado; filtros por categoría, estado, sede y disponibles.
- Publicar: foto con vista previa, editar, eliminar (con confirmación), estado de cada publicación.
- Propuestas: recibidas, enviadas, pendientes, aceptadas, rechazadas e historial. Aceptar es una **transacción inmediata** de SQLite: marca ambos artículos como no disponibles, cancela propuestas competidoras, registra el intercambio y habilita el chat.
- Chat por intercambio aceptado, actualización cada 4 s, límite de 500 caracteres, sugerencias de puntos de encuentro (Biblioteca, Cafetería, Entrada principal, Plaza central).
- Perfil: editar datos, foto, contraseña, ver estadísticas. Correo y WhatsApp solo se muestran a la otra persona de un intercambio aceptado.
- Notificaciones con contador, marcar como leída y acceso directo a la propuesta o chat.
- Reportes de publicaciones y panel administrativo (usuarios, publicaciones, intercambios, reportes, suspender cuentas, estadísticas) con roles y permisos (`admin`, `moderador`, `estudiante`).
- Diseño responsive (menú móvil, tarjetas verticales) y colores centralizados en variables CSS (`:root` de `public/styles.css`).

## Seguridad
Consultas SQL parametrizadas, validación en servidor de todos los datos, imágenes verificadas por su firma real (JPG/PNG/WEBP, máx. 3 MB) con nombres aleatorios, escape de HTML en pantalla, cabeceras de seguridad (CSP, nosniff, frame-ancestors), verificación de origen en peticiones que modifican datos, y propiedad verificada en cada edición/eliminación.

## Pruebas
`npm test` ejecuta 59 comprobaciones de extremo a extremo (registro, login, publicación, filtros, propuestas, transacciones, chat, perfil, notificaciones, permisos de administración) sobre una base temporal.

## Estructura
```
server.js · config.js · .env · package.json
database/   database.js (conexión, semillas) · schema.sql
middleware/ auth.js · utils.js (imágenes, validación) · sessionStore.js
routes/     auth · articulos · propuestas · chat · perfil · notificaciones · admin
public/     index.html · admin.html · styles.css · core.js · app.js
            modules/ auth · explorar · publicar · propuestas · chat · perfil · notificaciones · administrador
            assets/  logo.svg · favicon.svg
uploads/    articulos/ · perfiles/
tests/      smoke.js
```
Las sedes y estados se editan en `config.js`; las categorías, en `database/database.js`.
