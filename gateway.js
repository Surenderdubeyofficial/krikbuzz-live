// Optional WebSocket tier. One publisher and any number of subscribing gateways.
import { createClient } from "redis";
import WebSocket, { WebSocketServer } from "ws";
const origin = process.env.ORIGIN || "http://localhost:8789",
  url = process.env.REDIS_URL || "redis://localhost:6379";
const channel = "krikbuzz:demo";
const socket = (since) =>
  new WebSocket(
    origin.replace(/^http/, "ws") + "/ws?matchId=demo&since=" + since,
    { handshakeTimeout: 10000 },
  );
const client = createClient({ url });
client.on("error", (e) => console.error(e.message));
await client.connect();
if (process.env.PUBLISH === "1") {
  async function start() {
    try {
      const state = (await (await fetch(origin + "/api/matches")).json())
        .matches[0];
      const upstream = socket(state.seq);
      upstream.on("message", (data) => {
        if (JSON.parse(data).type !== "snapshot")
          client
            .publish(channel, data.toString())
            .catch(() => upstream.terminate());
      });
      upstream.on("error", () => upstream.terminate());
      upstream.on("close", () => {
        client.publish(channel, "reset").catch(() => {});
        setTimeout(start, 1000);
      });
    } catch {
      setTimeout(start, 2000);
    }
  }
  start();
} else {
  const server = new WebSocketServer({
    port: Number(process.env.PORT || 19001),
    path: "/ws",
    maxPayload: 1024,
  });
  const reset = () => {
    for (const ws of server.clients) ws.close(1012);
  };
  client.on("reconnecting", reset);
  function send(ws, data, m) {
    if (ws.bufferedAmount > 4e6) return ws.close(1013);
    if (m.type === "ball") {
      if (m.seq <= ws.last) return;
      if (m.seq !== ws.last + 1) return ws.close(1012);
      ws.last = m.seq;
    }
    ws.send(data);
  }
  await client.subscribe(channel, (data) => {
    if (data === "reset") return reset();
    const m = JSON.parse(data);
    for (const ws of server.clients) {
      if (ws.readyState !== 1) continue;
      if (ws.pending) ws.pending.push([data, m]);
      else send(ws, data, m);
    }
  });
  server.on("connection", (ws, req) => {
    ws.on("error", () => ws.terminate());
    const params = new URL(req.url, origin).searchParams;
    ws.last = Number(params.get("since") || 0);
    if (
      params.get("matchId") !== "demo" ||
      !Number.isSafeInteger(ws.last) ||
      ws.last < 0
    )
      return ws.close(1008);
    // Buffer Redis events while the authoritative writer supplies ordered replay.
    ws.pending = [];
    const replay = socket(ws.last);
    ws.on("close", () => replay.terminate());
    replay.on("error", () => ws.close(1012));
    replay.on("close", () => {
      if (ws.pending) ws.close(1012);
    });
    replay.on("message", (data) => {
      if (!ws.pending || ws.readyState !== 1) return;
      const m = JSON.parse(data);
      send(ws, data.toString(), m);
      if (m.type === "snapshot") {
        for (const [raw, event] of ws.pending)
          if (
            event.type !== "chat" ||
            !m.chat.some(
              (c) =>
                c.at === event.at &&
                c.text === event.text &&
                c.name === event.name,
            )
          )
            send(ws, raw, event);
        ws.pending = null;
        replay.close();
      }
    });
  });
}
