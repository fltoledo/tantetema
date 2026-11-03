// Contador de partidas jugadas (tabla `partidas` en Supabase, ver supabase/partidas.sql).
// Va por la API REST con fetch, sin cargar supabase-js. Si falla, el juego sigue igual.
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "../config.js";

export function createStats({ url = SUPABASE_URL, key = SUPABASE_ANON_KEY, fetch = globalThis.fetch } = {}) {
  const enabled = Boolean(url && key);
  const rpc = (name, body = {}) =>
    fetch(`${url}/rest/v1/rpc/${name}`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).then((r) => {
      if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`);
      return r.status === 204 ? null : r.json();
    });

  return {
    enabled,
    // Se llama en cada revelación con el mismo id: la fila de la partida se actualiza.
    async record({ id, mode, teams, songs }) {
      if (!enabled || !id || songs < 1) return;
      try {
        await rpc("registrar_partida", { p_id: id, p_modo: mode, p_equipos: teams, p_canciones: songs });
      } catch {}
    },
    async totals() {
      if (!enabled) return null;
      try {
        const t = await rpc("estadisticas");
        return { games: Number(t.partidas) || 0, songs: Number(t.canciones) || 0 };
      } catch {
        return null;
      }
    },
  };
}

// "más de 1.200" suena mejor que "1.237"; con números chicos va el exacto.
export function roundDown(n) {
  if (n < 100) return n;
  const step = 10 ** Math.floor(Math.log10(n) - 1);
  return Math.floor(n / step) * step;
}
