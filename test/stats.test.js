import { test } from "node:test";
import assert from "node:assert/strict";
import { createStats, roundDown } from "../src/net/stats.js";

function fakeFetch(respond) {
  const calls = [];
  const fetch = async (url, opts) => {
    calls.push({ url, ...opts, body: JSON.parse(opts.body) });
    return respond(url);
  };
  return { fetch, calls };
}
const ok = (data) => ({ ok: true, status: data === null ? 204 : 200, json: async () => data });

test("record: manda la partida a registrar_partida con la key", async () => {
  const f = fakeFetch(() => ok(null));
  const stats = createStats({ url: "https://x.supabase.co", key: "k", fetch: f.fetch });
  await stats.record({ id: "abc", mode: "sim", teams: 3, songs: 4 });
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].url, "https://x.supabase.co/rest/v1/rpc/registrar_partida");
  assert.equal(f.calls[0].headers.apikey, "k");
  assert.deepEqual(f.calls[0].body, { p_id: "abc", p_modo: "sim", p_equipos: 3, p_canciones: 4 });
});

test("record: sin config o sin canciones no manda nada, y los errores no cortan el juego", async () => {
  const f = fakeFetch(() => {
    throw new Error("sin red");
  });
  await createStats({ url: "", key: "", fetch: f.fetch }).record({ id: "a", mode: "sim", teams: 1, songs: 1 });
  const stats = createStats({ url: "u", key: "k", fetch: f.fetch });
  await stats.record({ id: "a", mode: "sim", teams: 1, songs: 0 });
  assert.equal(f.calls.length, 0);
  await stats.record({ id: "a", mode: "sim", teams: 1, songs: 1 });
  assert.equal(f.calls.length, 1);
});

test("totals: lee estadisticas y devuelve null si falla", async () => {
  const good = createStats({ url: "u", key: "k", fetch: fakeFetch(() => ok({ partidas: 12, canciones: 340 })).fetch });
  assert.deepEqual(await good.totals(), { games: 12, songs: 340 });
  const bad = createStats({ url: "u", key: "k", fetch: fakeFetch(() => ({ ok: false, status: 404 })).fetch });
  assert.equal(await bad.totals(), null);
});

test("roundDown: redondea para abajo a dos cifras", () => {
  assert.equal(roundDown(87), 87);
  assert.equal(roundDown(137), 130);
  assert.equal(roundDown(1237), 1200);
  assert.equal(roundDown(20000), 20000);
});
