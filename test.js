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
