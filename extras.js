import { buildPushPayload } from "@block65/webcrypto-web-push";
export async function keys(storage) {
  const saved = await storage.get("vapid");
  if (saved) return saved;
  const pair = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign", "verify"],
  );
  const raw = await crypto.subtle.exportKey("raw", pair.publicKey);
  const result = {
    subject: "https://github.com/Surenderdubeyofficial/krikbuzz-live",
    publicKey: btoa(String.fromCharCode(...new Uint8Array(raw)))
      .replaceAll("+", "-")
      .replaceAll("/", "_")
      .replace(/=+$/, ""),
    privateKey: (await crypto.subtle.exportKey("jwk", pair.privateKey)).d,
  };
  await storage.put("vapid", result);
  return result;
}
export function validSubscription(sub) {
  try {
    const url = new URL(sub.endpoint);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com)$/.test(
        url.hostname,
      ) &&
      sub.endpoint.length < 2048 &&
      /^[\w-]{87}$/.test(sub.keys.p256dh) &&
      /^[\w-]{22}$/.test(sub.keys.auth)
    );
  } catch {
    return false;
  }
}
export async function notify(q, vapid, b) {
  const subscriptions = q("SELECT * FROM alerts");
  for (let i = 0; i < subscriptions.length; i += 5)
    await Promise.allSettled(
      subscriptions.slice(i, i + 5).map(async (row) => {
        const payload = await buildPushPayload(
          {
            data: JSON.stringify({
              body:
                b.batter +
                " out • " +
                b.total +
                "/" +
                b.wickets +
                " after " +
                b.overs +
                " overs",
              seq: b.seq,
            }),
            options: { ttl: 45 },
          },
          JSON.parse(row.data),
          vapid,
        );
        const res = await fetch(row.endpoint, {
          ...payload,
          redirect: "error",
          signal: AbortSignal.timeout(4500),
        });
        if ([404, 410].includes(res.status))
          q("DELETE FROM alerts WHERE endpoint=?", row.endpoint);
      }),
    );
}
export function recap(s) {
  const best = s.bat.reduce((a, b) => (a.r >= b.r ? a : b)),
    peak = Math.max(...s.history);
  const margin = s.total - s.target + 1;
  return {
    innings: s.innings,
    title: s.team + " " + s.total + "/" + s.wickets,
    highlights: [
      best.name + " led with " + best.r + " off " + best.b + ".",
      "Over " + (1 + s.history.indexOf(peak)) + " produced " + peak + " runs.",
      s.target
        ? margin > 0
          ? "Australia won by " + (10 - s.wickets) + " wickets."
          : margin === 0
            ? "Scores tied."
            : "India won by " + -margin + " runs."
        : "Australia need " + (s.total + 1) + " to win.",
    ],
    history: s.history,
  };
}
