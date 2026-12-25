export const teams = ["India", "Australia"];
const sides = [
  "Rohit Gill Kohli Iyer Rahul Hardik Jadeja Axar Kuldeep Bumrah Siraj",
  "Head Warner Marsh Smith Maxwell Carey Green Starc Cummins Zampa Hazlewood",
].map((x) => x.split(" "));
export function fresh(i = 1, seq = 0, target = 0) {
  return {
    innings: i,
    seq,
    target,
    team: teams[(i - 1) % 2],
    total: 0,
    wickets: 0,
    legal: 0,
    strike: 0,
    other: 1,
    bat: sides[(i - 1) % 2].map((name) => ({ name, r: 0, b: 0 })),
    history: [],
    recent: [],
    overRuns: 0,
    done: false,
  };
}
export const buckets = ["0-5", "6-10", "11+"];
export function points(r, b) {
  return [10, 3, 0][
    Math.abs((r < 6 ? 0 : r < 11 ? 1 : 2) - buckets.indexOf(b))
  ];
}
export function deliver(s, x) {
  if (s.done) s = fresh(s.innings + 1, s.seq, s.innings % 2 ? s.total + 1 : 0);
  let over = Math.floor(s.legal / 6) + 1,
    b = s.bat[s.strike],
    wide = x === "Wd",
    runs = wide ? 1 : Number(x) || 0;
  s.seq++;
  s.total += runs;
  s.overRuns += runs;
  if (!wide) {
    s.legal++;
    b.b++;
    b.r += runs;
    if (runs === 4) b.fours = (b.fours || 0) + 1;
    if (runs === 6) b.sixes = (b.sixes || 0) + 1;
  }
  if (x === "W") {
    s.wickets++;
    s.strike = s.wickets + 1;
  }
  function swap() {
    [s.strike, s.other] = [s.other, s.strike];
  }
  if (!wide && runs % 2) swap();
  s.done =
    s.legal >= 120 || s.wickets === 10 || !!(s.target && s.total >= s.target);
  let ended = (!wide && s.legal % 6 === 0) || s.done;
  s.recent.push(x);
  let ball = {
    type: "ball",
    matchId: "demo",
    seq: s.seq,
    innings: s.innings,
    over,
    ball: s.legal % 6 || 6,
    batter: b.name,
    runs,
    legal: !wide,
    wicket: x === "W",
    result: x,
    total: s.total,
    wickets: s.wickets,
    overs: Math.floor(s.legal / 6) + "." + (s.legal % 6),
    runRate: s.legal ? +((6 * s.total) / s.legal).toFixed(2) : 0,
    at: Date.now(),
  };
  if (ended) {
    ball.overTotal = s.overRuns;
    s.history.push(s.overRuns);
    s.overRuns = 0;
    s.recent = [];
    swap();
  }
  ball.commentary =
    b.name +
    ({
      W: " is out.",
      Wd: " watches a wide.",
      0: " plays a dot ball.",
      4: " hits four!",
      6: " clears the rope for six!",
    }[x] || " takes " + runs + (runs === 1 ? " run." : " runs."));
  return { s, ball };
}
