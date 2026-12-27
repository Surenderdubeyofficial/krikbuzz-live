import test from "node:test";
import assert from "node:assert/strict";
import { fresh, deliver, points } from "./engine.js";
test("wide, wicket and over totals", () => {
  let s = fresh(),
    ball;
  for (let x of ["Wd", 1, 2, 4, 6, "W", 0]) ({ s, ball } = deliver(s, x));
  assert.equal(s.legal, 6);
  assert.equal(s.wickets, 1);
  assert.equal(ball.overTotal, 14);
  assert.equal(ball.runRate, 14);
  assert.equal(ball.seq, 7);
});
test("continuous sequence through chase and restart", () => {
  let s = fresh();
  for (let i = 0; i < 10; i++) deliver(s, "W");
  s = deliver(s, 1).s;
  assert.equal(s.target, 1);
  assert(s.done);
  s = deliver(s, 4).s;
  assert.equal(s.seq, 12);
  assert.equal(s.innings, 3);
  assert.equal(s.total, 4);
});
test("prediction boundaries", () =>
  assert.deepEqual(
    [5, 6, 10, 11].map((r) => points(r, "0-5")),
    [10, 3, 3, 0],
  ));
const base = process.env.BASE_URL;
test("HTTP contract and roles", { skip: !base }, async () => {
  let token;
  async function call(path, data, status = 200) {
    let r = await fetch(
      base + "/api/" + path,
      data
        ? {
            method: "POST",
            headers: {
              Authorization: "Bearer " + token,
              "Content-Type": "application/json",
            },
            body: JSON.stringify(data),
          }
        : {},
    );
    let j = await r.json();
    assert.equal(r.status, status, JSON.stringify(j).slice(0, 120));
    return j;
  }
  assert.deepEqual(await call("health"), { status: "ok" });
  let user = {
    email: crypto.randomUUID() + "@example.com",
    password: crypto.randomUUID(),
    name: "Test fan",
    role: "admin",
  };
  let signup = await call("auth/signup", user);
  assert.equal(signup.user.role, "fan");
  token = (await call("auth/login", user)).token;
  const m = "matches/demo/";
  await call(m + "simulate", {}, 403);
  await call(m + "admin", {}, 403);
  assert.equal((await call(m + "profile", {})).role, "fan");
  await call(m + "alerts", { endpoint: "https://example.com" }, 400);
  let s = (await call("matches")).matches[0];
  let seq = Math.max(0, s.seq - 3);
  for (let b of (await call(m + "balls?since=" + seq)).balls)
    assert.equal(b.seq, ++seq);
  let pick = {
    innings: s.innings,
    over: Math.floor(s.legal / 6) + 1 + Number(!!s.recent.length),
    bucket: "6-10",
  };
  if (!s.done && pick.over <= 20) {
    await call(m + "predictions", pick);
    await call(m + "predictions", pick, 409);
  }
  await call(m + "leaderboard");
  assert.match(
    (await call(m + "ask", { question: "Who is the top scorer?" })).answer,
    /runs/,
  );
  await call(m + "chat", { text: "idiot" }, 422);
  for (let i = 0; i < 5; i++) await call(m + "chat", { text: "Nice play" });
  await call(m + "chat", { text: "Again" }, 429);
});
import { validSubscription, keys, recap, notify } from "./extras.js";
import { ai, diagnostics } from "./inference.js";
test("innings recap includes three factual highlights and the result", () => {
  const s = fresh(2, 100, 7);
  deliver(s, 6);
  deliver(s, 1);
  const r = recap(s);
  assert.equal(r.highlights.length, 3);
  assert.match(r.highlights[2], /won by 10 wickets/);
  assert.deepEqual(r.history, [7]);
});
test("inference uses Gemini first and falls back to Groq", async (t) => {
  const mocked = t.mock.method(globalThis, "fetch", async (url) =>
    String(url).includes("generativelanguage.googleapis.com")
      ? Response.json({
          candidates: [{ content: { parts: [{ text: "top" }] } }],
        })
      : Response.json({ choices: [{ message: { content: "top" } }] }),
  );
  assert.equal(
    await ai({ GROQ_API_KEY: "test", GEMINI_API_KEY: "test" }, "top scorer"),
    "top",
  );
  assert.equal(mocked.mock.calls.length, 1);
  assert.equal(diagnostics["gemini-3.5-flash-lite"], "Ready");
});
test("inference falls back to Groq when Gemini is rate limited", async (t) => {
  const mocked = t.mock.method(globalThis, "fetch", async (url) =>
    String(url).includes("generativelanguage.googleapis.com")
      ? new Response("", { status: 429 })
      : Response.json({ choices: [{ message: { content: "top" } }] }),
  );
  assert.equal(
    await ai({ GROQ_API_KEY: "test", GEMINI_API_KEY: "test" }, "top scorer"),
    "top",
  );
  assert.equal(mocked.mock.calls.length, 2);
  assert.match(diagnostics["gemini-3.5-flash-lite"], /HTTP 429/);
});

test("Web Push encrypts a wicket and retires expired subscriptions", async (t) => {
  const store = new Map(),
    vap = await keys({
      get: (k) => store.get(k),
      put: (k, v) => store.set(k, v),
    });
  const pair = await crypto.subtle.generateKey(
    { name: "ECDH", namedCurve: "P-256" },
    true,
    ["deriveBits"],
  );
  const sub = {
    endpoint: "https://fcm.googleapis.com/fcm/send/test",
    keys: {
      auth: crypto.randomBytes
        ? crypto.randomBytes(16).toString("base64url")
        : Buffer.from(crypto.getRandomValues(new Uint8Array(16))).toString(
            "base64url",
          ),
      p256dh: Buffer.from(
        await crypto.subtle.exportKey("raw", pair.publicKey),
      ).toString("base64url"),
    },
  };
  assert(validSubscription(sub));
  assert(!validSubscription({ ...sub, endpoint: "https://example.com/" }));
  const mocked = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response("", { status: 410 }),
  );
  let removed;
  await notify(
    (sql, e) =>
      sql.startsWith("SELECT")
        ? [{ endpoint: sub.endpoint, data: JSON.stringify(sub) }]
        : (removed = e),
    vap,
    { seq: 99, batter: "Kohli", total: 12, wickets: 1, overs: "1.2" },
  );
  assert.equal(mocked.mock.calls.length, 1);
  assert.equal(removed, sub.endpoint);
});
