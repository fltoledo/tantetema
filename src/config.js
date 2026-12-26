// Configuración pública del sitio.
// En el sitio publicado, el workflow de deploy completa este valor con la variable ABLY_KEY
// (Settings → Secrets and variables → Actions → Variables), así la key no queda en los commits.
// Igual termina en el navegador de todos: tiene que ser una key que solo pueda publicar y
// suscribirse en los canales "tantetema:*". Nunca uses la Root key.
// Si queda vacía, el juego funciona en un solo navegador (pestañas) para probar.
export const ABLY_KEY = "";
