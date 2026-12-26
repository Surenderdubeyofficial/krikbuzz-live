// Read-only. Compare production assets to the checked-out build, then check the feed.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { readFile, readdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
const origin = new URL(
  process.argv[2] || "https://krikbuzz-live.sequoia-condition.workers.dev",
);
const run = promisify(execFile);
async function get(path) {
  const { stdout } = await run(
    "curl",
    ["-fsSL", "--max-time", "25", "--retry", "1", new URL(path, origin).href],
    { encoding: "buffer", maxBuffer: 2e6 },
  );
  return stdout;
}
const json = async (path) => JSON.parse(await get(path));
const match = async () =>
  (await json("/api/matches")).matches.find((m) => m.id === "demo");
assert.deepEqual(await json("/api/health"), { status: "ok" });
const start = await match();
const checks = await Promise.allSettled([
  ...(await readdir("public")).map(async (file) => {
    const live = await get(file === "index.html" ? "/" : "/" + file);
    assert(
      live.equals(await readFile("public/" + file)),
      file + " differs from the current source",
    );
  }),
  (async () => {
    const { key } = await json("/api/matches/demo/push-key");
    assert.match(key, /^[\w-]{87}$/);
  })(),
  (async () => {
    await sleep(6100);
    const { balls } = await json("/api/matches/demo/balls?since=" + start.seq);
    assert(balls.length >= 1, "No new deliveries received");
    for (const [i, b] of balls.entries()) {
      assert.equal(b.seq, start.seq + i + 1);
      assert.equal(b.type, "ball");
    }
    console.log(
      balls.length,
      "ordered deliveries,",
      balls.filter((b) => b.ai).length,
      "marked AI",
    );
  })(),
]);
for (const c of checks)
  if (c.status === "rejected") {
    console.error(c.reason.message);
    process.exitCode = 1;
  }
if (!process.exitCode)
  console.log(
    "All static assets match, Web Push key available and demo advancing.",
  );
