import test from "node:test";
import assert from "node:assert/strict";
import { openRoom } from "../src/net/transport.js";

function emitter(state) {
  const fns = new Set();
  return {
    state,
    on: (f) => fns.add(f),
    off: (f) => fns.delete(f),
    set(s) {
      this.state = s;
      for (const f of [...fns]) f({ current: s });
    },
  };
}

function fakeAbly() {
  const connection = emitter("connecting");
  const channel = Object.assign(emitter("attaching"), {
    published: [],
    listener: null,
    detached: false,
    subscribe: async (_event, f) => void (channel.listener = f),
    unsubscribe: () => (channel.listener = null),
    publish: async (event, data) => void channel.published.push({ event, data }),
    detach: async () => void (channel.detached = true),
  });
  const names = [];
  return { connection, channel, names, channels: { get: (n) => (names.push(n), channel) } };
}

const tick = () => new Promise((r) => setTimeout(r));

test("ably: los envíos esperan a que el canal escuche", async () => {
  const client = fakeAbly();
  const statuses = [];
  const room = await openRoom("abcd", { onMessage() {}, onStatus: (s) => statuses.push(s) }, { client });
  assert.deepEqual(client.names, ["tantetema:ABCD"]);
  room.send({ type: "hello" });
  client.connection.set("connected");
  await tick();
  assert.equal(client.channel.published.length, 0);
  client.channel.set("attached");
  await tick();
  assert.deepEqual(client.channel.published, [{ event: "msg", data: { type: "hello" } }]);
  assert.deepEqual(statuses, ["connecting", "connected"]);
});

test("ably: avisa el corte y la reconexión sin repetir estados", async () => {
  const client = fakeAbly();
  const statuses = [];
  await openRoom("abcd", { onMessage() {}, onStatus: (s) => statuses.push(s) }, { client });
  await tick();
  client.connection.set("connected");
  client.channel.set("attached");
  client.connection.set("disconnected");
  client.connection.set("suspended");
  client.connection.set("connecting");
  client.connection.set("connected");
  assert.deepEqual(statuses, ["connecting", "connected", "offline", "connecting", "connected"]);
});

test("ably: entrega los mensajes y al cerrar deja de escuchar", async () => {
  const client = fakeAbly();
  const got = [];
  const statuses = [];
  const room = await openRoom("abcd", { onMessage: (m) => got.push(m), onStatus: (s) => statuses.push(s) }, { client });
  await tick();
  client.channel.listener({ name: "msg", data: { type: "state" } });
  assert.deepEqual(got, [{ type: "state" }]);
  room.close();
  client.connection.set("failed");
  assert.equal(client.channel.listener, null);
  assert.equal(client.channel.detached, true);
  assert.deepEqual(statuses, ["connecting"]);
});
