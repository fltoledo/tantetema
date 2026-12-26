// Canal de mensajes de una sala. Todos los celus de la sala escuchan el mismo canal.
//  - ably: Ably Pub/Sub (sin base de datos ni historial).
//  - local: BroadcastChannel entre pestañas del mismo navegador (desarrollo).
import { ABLY_KEY } from "../config.js";

const ABLY_ESM = "https://cdn.jsdelivr.net/npm/ably@2.30.0/+esm";

export const hasRemote = () => Boolean(ABLY_KEY);

let clientPromise = null;
function ablyClient() {
  if (!clientPromise) {
    clientPromise = import(ABLY_ESM).then(({ default: Ably }) => new Ably.Realtime({ key: ABLY_KEY, echoMessages: false }));
    // Si no se pudo bajar la librería, el próximo intento la pide de nuevo.
    clientPromise.catch(() => (clientPromise = null));
  }
  return clientPromise;
}

// Solo estamos conectados si anda la conexión y además el canal está escuchando.
function statusOf(connection, channel) {
  if (channel.state === "failed" || channel.state === "suspended") return "offline";
  if (connection.state === "connected") return channel.state === "attached" ? "connected" : "connecting";
  return connection.state === "initialized" || connection.state === "connecting" ? "connecting" : "offline";
}

// onMessage(msg) recibe objetos {type, ...}. onStatus("connected" | "connecting" | "offline").
// `client` permite pasar un cliente de Ably propio (tests).
export async function openRoom(code, { onMessage, onStatus = () => {} }, { client = null } = {}) {
  const name = "tantetema:" + code.toUpperCase();
  if (!client && !hasRemote()) {
    const bc = new BroadcastChannel(name);
    bc.onmessage = (e) => onMessage(e.data);
    queueMicrotask(() => onStatus("connected"));
    return {
      kind: "local",
      send: async (msg) => bc.postMessage(msg),
      close: () => bc.close(),
    };
  }

  const ably = client || (await ablyClient());
  const channel = ably.channels.get(name);
  // Lo que se manda antes de suscribirse sale igual, pero la respuesta llega a un canal
  // que todavía no escucha y se pierde. Por eso los envíos esperan la primera suscripción.
  let subscribed;
  const ready = new Promise((resolve) => (subscribed = resolve));
  let last = null;
  const update = () => {
    const status = statusOf(ably.connection, channel);
    if (status === last) return;
    last = status;
    if (status === "connected") subscribed();
    onStatus(status);
  };
  const receive = ({ data }) => onMessage(data);
  ably.connection.on(update);
  channel.on(update);
  // Los errores de suscripción se ven en el estado del canal.
  channel.subscribe("msg", receive).catch(() => {});
  // Diferido, para que quien abre la sala ya tenga el objeto cuando llega el primer estado.
  queueMicrotask(update);
  return {
    kind: "ably",
    send: async (msg) => {
      await ready;
      return channel.publish("msg", msg);
    },
    close: () => {
      ably.connection.off(update);
      channel.off(update);
      channel.unsubscribe("msg", receive);
      channel.detach().catch(() => {});
    },
  };
}
