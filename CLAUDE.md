# Tantetema: contexto para Claude

Juego de fiesta estilo "línea de tiempo musical": un celu modera y pone la música, y cada equipo ubica las canciones por año desde su propio celu. Autor: Fede (Federico Toledo). Todo en español rioplatense.

## Decisiones tomadas

- **Sitio estático en GitHub Pages**, sin backend propio. Deploy con `.github/workflows/pages.yml` (tests → deploy).
- **Sincronización**: Ably Pub/Sub, sin base de datos (`src/net/transport.js`). La key es pública en el sitio, pero limitada a publicar y suscribirse en `tantetema:*`. No se commitea: el deploy la toma de la variable `ABLY_KEY` de GitHub Actions y falla si no está. Con `src/config.js` vacío, cae a `BroadcastChannel` (pestañas del mismo navegador).
- **SDK de Ably**: `@ably/pubsub-device`, no `ably`: las cuentas nuevas cobran por usuario activo y rechazan el paquete viejo (error 40168). Exige un `clientId`; va uno al azar por navegador, guardado en `localStorage`, para no gastar de más los 500 usuarios activos por mes del plan gratis.
- **Sin Supabase ni contador de partidas**: se sacaron porque el plan gratis pausa la base por inactividad y el contador existía sobre todo para evitarlo. Se evaluó Vercel: sus WebSockets necesitan un almacén externo para comunicar instancias, así que se siguió en Pages.
- **El celu del moderador es la fuente de verdad** (`src/host.js`): corre `Game`, elige las canciones y publica `game.view({ role: "team" })`, que no incluye la canción antes de revelar. Los equipos (`src/team.js`) mandan acciones `place`, `unplace`, `challenge` y `buy`.
- **Canciones al azar desde Deezer** (API pública, por JSONP porque no tiene CORS): búsqueda de playlists por país o estilo (`src/sources/presets.js`) más búsquedas y playlists propias del moderador. Se filtran por `rank`, versiones (en vivo, remix, karaoke), un máximo de 2 por artista y sin repetidos.
- **El año se resuelve cruzando fuentes** (`src/sources/resolver.js`): fecha de Deezer (si el álbum no es compilado) + MusicBrainz por ISRC + MusicBrainz por artista y título → se toma el más antiguo. Si no hay dato confiable, el tema se descarta. MusicBrainz permite 1 request por segundo.
- **No se usa la API de Spotify**: desde feb-2026 el modo desarrollo exige Premium, tiene un tope de 5 usuarios, no devuelve `popularity` y no lee playlists ajenas. Spotify y YouTube quedan solo como links de búsqueda.
- **Reglas**: modo "todos a la vez" (por defecto) o "por turnos" con desafíos (1 ficha). Fichas: +1 si adivinan artista y canción (lo otorga el moderador), comprar carta por 3, máximo 5. El moderador puede corregir el año después de revelar y la ronda se recalcula.

## Desarrollo

- Sin build ni dependencias. `npm run dev` sirve el sitio y `npm test` corre los tests con `node:test`.
- `?mock` en la URL usa canciones fijas, sin red.
- La lógica del juego (`src/game.js`) y las fuentes no tocan el DOM, para que sean testeables desde Node.

## Pendiente

- **Probar con red real**: Deezer por JSONP, MusicBrainz por CORS y Ably. Nunca se probaron fuera del entorno de desarrollo (allí esos servicios estaban bloqueados).
- Verificar que los previews de Deezer reproduzcan en iOS Safari.
- Ajustar los umbrales de `rank` en `feed.js` según cómo salgan los mazos por país.
