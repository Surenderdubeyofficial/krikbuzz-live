import WebSocket from "ws";
import assert from "node:assert/strict";
const state = (
  await (
    await fetch(
      (process.env.ORIGIN || "http://localhost:8789") + "/api/matches",
    )
  ).json()
).matches[0];
const timer = setTimeout(() => {
  throw Error("Gateway timeout");
}, 30000);
const result = await Promise.all(
  Array.from(
    { length: 50 },
    (_, i) =>
      new Promise((resolve, reject) => {
        let n = state.seq - 2;
        const ws = new WebSocket(
          "ws://127.0.0.1:" + (19001 + (i % 2)) + "/ws?matchId=demo&since=" + n,
        );
        ws.on("error", reject);
        ws.on("message", (data) => {
          const m = JSON.parse(data);
          if (m.type === "ball") {
            assert.equal(m.seq, ++n);
            if (n === state.seq + 4) {
              resolve(n);
              ws.close();
            }
          }
        });
      }),
  ),
);
clearTimeout(timer);
console.log(result.length, "clients through sequence", result[0]);
