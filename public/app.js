let speak = false;
const $ = (id) => document.getElementById(id),
  api = "/api/matches/demo/",
  esc = (x) =>
    String(x)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
let s = JSON.parse(localStorage.score || "null"),
  feed = JSON.parse(localStorage.feed || "[]"),
  seq = s?.seq || 0,
  tab = 0,
  token = sessionStorage.token,
  signup = false,
  timer;
let summary = JSON.parse(localStorage.recap || "null"),
  selected = 0;
function toast(x) {
  $("toast").textContent = x;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 3500);
}
let dialog = $("authDialog"),
  auth = $("auth"),
  inputs = auth.querySelectorAll("input");
function label() {
  $("login").textContent = token ? "Sign out" : "Sign in";
}
label();
$("login").onclick = () => {
  if (token) {
    sessionStorage.clear();
    token = null;
    label();
    render();
  } else dialog.showModal();
};
$("close").onclick = () => dialog.close();
$("switch").onclick = () => {
  signup = !signup;
  inputs[0].hidden = !signup;
  inputs[0].required = signup;
  auth.querySelector("h2").textContent = signup ? "Create account" : "Sign in";
  $("switch").textContent = signup ? "Sign in" : "Create account";
};
async function post(path, data) {
  let r = await fetch(path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: JSON.stringify(data),
  });
  let d = await r.json();
  if (!r.ok) {
    if (r.status === 401 && !dialog.open) {
      token = null;
      sessionStorage.clear();
      label();
      dialog.showModal();
    }
    throw Error(d.error);
  }
  return d;
}
auth.onsubmit = async (e) => {
  e.preventDefault();
  try {
    let d = await post("/api/auth/" + (signup ? "signup" : "login"), {
      email: inputs[1].value,
      password: inputs[2].value,
      name: inputs[0].value,
    });
    sessionStorage.token = token = d.token;
    sessionStorage.uid = d.user.id;
    const account = await post(api + "profile", {});
    for (const p of account.picks)
      localStorage[sessionStorage.uid + "-" + p.i + "-" + p.o] = p.b;
    label();
    dialog.close();
    auth.reset();
    render();
    toast("Welcome, " + d.user.name);
  } catch (e) {
    auth.querySelector("p").textContent = e.message;
  }
};
function chip(x) {
  return '<span class="ball x' + x + '">' + x + "</span>";
}
function render() {
  if (!s) return;
  if (summary) {
    $("summary").hidden = false;
    $("summary").querySelector("summary").textContent =
      "Innings recap   ·   " + summary.title;
    $("summary").querySelector("div").innerHTML =
      (summary.line ? "<b>✦ </b>" + esc(summary.line) : "") +
      "<ol>" +
      summary.highlights.map((t) => "<li>" + esc(t) + "</li>").join("") +
      "</ol>";
  }
  let over = Math.floor(s.legal / 6),
    next = over + 1 + Number(!!s.recent.length),
    key = sessionStorage.uid + "-" + s.innings + "-" + next;
  $("hero").innerHTML =
    "<b>● " +
    (s.done ? "INNINGS CLOSED" : "INNINGS " + (s.target ? 2 : 1)) +
    "</b> &nbsp; " +
    s.team +
    " batting" +
    (s.target ? " · Target " + s.target : "") +
    "<h1>" +
    s.total +
    "/" +
    s.wickets +
    " <span>" +
    over +
    "." +
    (s.legal % 6) +
    " overs &nbsp; · &nbsp; CRR " +
    (s.legal ? (s.total * 6) / s.legal : 0).toFixed(2) +
    "</span></h1>" +
    [s.strike, s.other]
      .map((i, j) =>
        s.bat[i]
          ? s.bat[i].name +
            (j ? "" : " *") +
            " &nbsp; <b>" +
            s.bat[i].r +
            "</b> (" +
            s.bat[i].b +
            ")"
          : "",
      )
      .join(" &nbsp; &nbsp; ") +
    "<div class=line><small>THIS OVER &nbsp;</small>" +
    s.recent.map(chip).join("") +
    chip("·").repeat(6 - (s.legal % 6)) +
    "</div>";
  if ($("predict").dataset.key !== key + s.done + localStorage[key]) {
    $("predict").dataset.key = key + s.done + localStorage[key];
    $("predict").innerHTML =
      next > 20 || s.done
        ? "<p>Predictions reopen next innings</p>"
        : "Runs in over " +
          next +
          "? <div class=line>" +
          ["0-5", "6-10", "11+"]
            .map(
              (b) =>
                "<button " +
                (localStorage[key] ? "disabled " : "") +
                'class="' +
                (localStorage[key] === b ? "selected" : "") +
                '">' +
                b +
                "</button>",
            )
            .join("") +
          "</div>";
    $("predict")
      .querySelectorAll("button")
      .forEach(
        (el) =>
          (el.onclick = async () => {
            try {
              await post(api + "predictions", {
                bucket: el.textContent,
                innings: s.innings,
                over: next,
              });
              localStorage[key] = el.textContent;
              render();
              toast("Prediction locked");
            } catch (e) {
              toast(e.message);
            }
          }),
      );
  }
  $("panel").hidden = tab === 3;
  $("chatbox").hidden = tab !== 3;
  if (
    tab === 2 &&
    $("panel").dataset.version === s.innings + "-" + s.history.length
  )
    return;
  $("panel").dataset.version =
    tab === 2 ? s.innings + "-" + s.history.length : "";
  $("panel").innerHTML =
    tab === 0
      ? "<h2>Ball by ball</h2>" +
        (feed
          .map(
            (b) =>
              "<div class=row><small>" +
              b.overs +
              "</small>" +
              chip(b.result) +
              "<div>" +
              (b.ai ? "<b>✦ </b>" : "") +
              esc(b.commentary) +
              "</div><small>" +
              b.total +
              "/" +
              b.wickets +
              "</small></div>",
          )
          .join("") || "Waiting for the first delivery…")
      : tab === 1
        ? "<h2>" +
          s.team +
          " · Batting</h2>" +
          s.bat
            .map(
              (b, i) =>
                "<div class=row><div>" +
                b.name +
                " <small>" +
                (b.fours || 0) +
                "×4 · " +
                (b.sixes || 0) +
                "×6</small>" +
                (s.strike === i ? " *" : "") +
                "</div>" +
                b.r +
                " (" +
                b.b +
                ") <small>SR " +
                (b.b ? Math.round((b.r * 100) / b.b) : "–") +
                "</small></div>",
            )
            .join("")
        : graph() +
          "<h2>Runs per over</h2>" +
          (s.history.length
            ? "<div class=chart>" +
              s.history
                .map(
                  (r, i) =>
                    '<div title="Over ' +
                    (i + 1) +
                    '" style="height:' +
                    (20 + (130 * r) / Math.max(1, ...s.history)) +
                    'px">' +
                    r +
                    "</div>",
                )
                .join("") +
              "</div><p>Over 1 → " +
              s.history.length +
              "</p>"
            : "Waiting for the first complete over.");
}
document.querySelectorAll("nav button").forEach(
  (el, i) =>
    (el.onclick = () => {
      document.querySelector(".on").classList.remove("on");
      el.classList.add("on");
      tab = i;
      render();
    }),
);
for (let id of ["ask", "chat"])
  $(id).onsubmit = async (e) => {
    e.preventDefault();
    let input = $(id).querySelector("input");
    if (id === "ask") $("answer").textContent = "Checking the scorecard…";
    try {
      let d = await post(api + id, {
        [id === "ask" ? "question" : "text"]: input.value,
      });
      input.value = "";
      if (d.answer) {
        $("answer").textContent = d.answer;
        if (speak && window.speechSynthesis)
          speechSynthesis.speak(new SpeechSynthesisUtterance(d.answer));
        speak = false;
      }
    } catch (e) {
      if (id === "ask") $("answer").textContent = e.message;
      else toast(e.message);
    }
  };
for (let id of ["quick", "rate"])
  $(id).onclick = () => {
    $("ask").querySelector("input").value = $(id).textContent;
    $("ask").requestSubmit();
  };
function chat(m) {
  let box = $("messages");
  if (!box.children.length) box.textContent = "";
  box.insertAdjacentHTML(
    "beforeend",
    "<p><b>" + esc(m.name) + "</b> " + esc(m.text) + "</p>",
  );
  if (box.children.length > 60) box.firstChild.remove();
  box.scrollTop = box.scrollHeight;
}
async function connect() {
  try {
    if (!s) {
      s = (await (await fetch("/api/matches")).json()).matches[0];
      seq = s.seq;
      feed = (
        await (await fetch(api + "balls?since=" + Math.max(0, seq - 15))).json()
      ).balls
        .filter((b) => b.seq <= seq)
        .reverse();
      render();
    }
    let ws = new WebSocket(
      location.origin.replace("http", "ws") + "/ws?matchId=demo&since=" + seq,
    );
    let timeout;
    function watch() {
      clearTimeout(timeout);
      timeout = setTimeout(() => ws.close(), 12000);
    }
    watch();
    ws.onclose = () => {
      clearTimeout(timeout);
      $("status").textContent = "Reconnecting…";
      setTimeout(connect, 1300);
    };
    ws.onmessage = (e) => {
      watch();
      let m = JSON.parse(e.data);
      if (m.summary && (!summary || summary.innings <= m.summary.innings)) {
        summary = m.summary;
        localStorage.recap = JSON.stringify(summary);
        render();
      }
      if (m.type === "ball") {
        if (m.state && [4, 6, "W"].includes(m.result)) celebrate(m.result);
        if (m.seq <= seq) return;
        if (m.seq !== seq + 1) return ws.close();
        seq = m.seq;
        let { state, ...ball } = m;
        feed = [ball, ...feed].slice(0, 24);
      }
      if (m.type === "comment") {
        let b = feed.find((b) => b.seq === m.seq);
        if (b) {
          b.commentary = m.line;
          b.ai = true;
          render();
        }
      }
      if (m.type === "chat") chat(m);
      if (m.chat) {
        $("messages").textContent = "Start the conversation";
        m.chat.forEach(chat);
      }
      if (m.type === "board" && $("account").open) profile(true);
      if (m.rows)
        $("board").innerHTML =
          m.rows
            .map(
              (r, i) =>
                "<div class=row>" +
                (i + 1) +
                "<div>" +
                esc(r.name) +
                "</div><b>" +
                r.points +
                " pts</b></div>",
            )
            .join("") || "Results appear after a predicted over.";
      if (m.state) {
        if (m.state.innings !== s?.innings) selected = 0;
        s = m.state;
        seq = s.seq;
        $("status").textContent = "● Live";
        localStorage.score = JSON.stringify(s);
        localStorage.feed = JSON.stringify(feed);
        render();
      }
    };
  } catch {
    $("status").textContent = "Offline";
    setTimeout(connect, 3000);
  }
}
initExtras();
render();
connect();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
function graph() {
  if (!s.history.length) return "";
  let previous =
    s.target && summary?.innings === s.innings - 1 ? summary.history : [];
  let total = (a) => a.reduce((r, v) => [...r, r.at(-1) + v], [0]),
    runs = total(s.history),
    prior = total(previous),
    scale = Math.max(20, ...runs, ...prior);
  const path = (a, color) =>
    '<polyline points="' +
    a.map((n, i) => [8 + 15 * i, 128 - (116 * n) / scale].join(",")).join(" ") +
    '" stroke="' +
    color +
    '" fill="none" stroke-width="3" stroke-linejoin="round"/>';
  const at = selected || s.history.length;
  return (
    "<h2>Run progression</h2><b>" +
    s.team +
    "</b>" +
    (previous.length
      ? ' &nbsp; <span style="color:#50badd">India</span>'
      : "") +
    '<svg viewBox="0 0 316 142" role="img" aria-label="Cumulative score by over">' +
    [12, 41, 70, 99, 128]
      .map((y) => '<path d="M8 ' + y + 'H308" stroke="var(--line)"/>')
      .join("") +
    path(prior, "#50badd") +
    path(runs, "var(--green)") +
    '<path id="marker" stroke="currentColor" stroke-dasharray="2 4" d="M' +
    (8 + 15 * at) +
    ' 10V130"/></svg><input type="range" aria-label="Inspect over" id="inspect" min="1" max="' +
    s.history.length +
    '" value="' +
    at +
    '"><p id="reading">' +
    reading(at) +
    "</p>"
  );
}
function reading(i) {
  return (
    "Over " +
    i +
    " · " +
    s.history.slice(0, i).reduce((a, b) => a + b, 0) +
    " runs · " +
    s.history[i - 1] +
    " this over"
  );
}
function celebrate(x) {
  const burst = $("burst");
  burst.className = "x" + x;
  burst.textContent = { 4: "FOUR", 6: "SIX", W: "WICKET" }[x];
  burst.hidden = false;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    burst.animate(
      [
        { opacity: 0, transform: "translateY(12px) scale(.8)" },
        { opacity: 1, transform: "none", offset: 0.25 },
        { opacity: 1, offset: 0.8 },
        { opacity: 0 },
      ],
      1100,
    );
  setTimeout(() => (burst.hidden = true), 1100);
}
async function profile(refresh = false) {
  try {
    let d = await post(api + "profile", {}),
      stats = d.stats;
    if (refresh === true && !$("account").open) return;
    $("personal").innerHTML =
      "<h2>" +
      esc(d.name) +
      "</h2><b>" +
      (stats.pts || 0) +
      " pts</b> · " +
      (stats.wins || 0) +
      " exact out of " +
      stats.n +
      ' settled<div id="control"></div><h3>Recent picks</h3>' +
      (d.picks
        .map(
          (p) =>
            "<div class=row>Inn " +
            p.i +
            " · Over " +
            p.o +
            "<div>" +
            esc(p.b) +
            "</div><b>" +
            (p.pts === null ? "Pending" : p.pts + " pts") +
            "</b></div>",
        )
        .join("") || "Choose a bucket to make your first prediction.");
    if (!$("account").open) $("account").showModal();
    if (d.role === "admin") {
      let info = await post(api + "admin", {});
      $("control").innerHTML =
        "<h3>Match control</h3><p>" +
        info.fans +
        " sockets · " +
        info.alerts +
        " alerts · Seq " +
        info.seq +
        "</p><p>" +
        info.ai +
        " AI lines in the last 15 balls</p><small>" +
        Object.entries(info.diagnostics)
          .map(([k, v]) => esc(k) + " · " + esc(v))
          .join("<br>") +
        '</small><p></p><button id="simulate">Simulate one delivery</button>';
      $("simulate").onclick = async () => {
        try {
          await post(api + "simulate", {});
          await profile();
        } catch (e) {
          $("control").textContent = e.message;
        }
      };
    }
  } catch (e) {
    toast(e.message);
  }
}
function initExtras() {
  $("profile").onclick = profile;
  $("dismiss").onclick = () => $("account").close();
  $("panel").oninput = (e) => {
    if (e.target.id === "inspect") {
      selected = Number(e.target.value);
      $("reading").textContent = reading(selected);
      $("marker").setAttribute("d", "M" + (8 + 15 * selected) + " 10V130");
    }
  };
  function theme() {
    document.body.classList.toggle("day", localStorage.theme === "day");
    $("theme").textContent = localStorage.theme === "day" ? "☾" : "☀";
  }
  theme();
  $("theme").onclick = () => {
    localStorage.theme = localStorage.theme === "day" ? "night" : "day";
    theme();
  };
  $("voice").onclick = () => {
    if (!token) return dialog.showModal();
    const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Rec)
      return toast(
        "Voice needs a speech-enabled browser. Type your question here.",
      );
    try {
      let rec = new Rec();
      rec.lang = "en-IN";
      rec.onstart = () => ($("voice").textContent = "Listening…");
      rec.onend = () => ($("voice").textContent = "Voice");
      rec.onerror = () =>
        toast("Microphone unavailable. Type your question instead.");
      rec.onresult = (e) => {
        speak = true;
        $("ask").querySelector("input").value = e.results[0][0].transcript;
        $("ask").requestSubmit();
      };
      rec.start();
    } catch {
      toast("Voice input unavailable");
    }
  };
  if ("PushManager" in window && navigator.serviceWorker)
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        if (sub) $("alerts").textContent = "Alerts on";
      });
  $("alerts").onclick = async () => {
    if (!token) return dialog.showModal();
    try {
      if (!("PushManager" in window) || !navigator.serviceWorker)
        throw Error("Web Push unavailable on this device");
      if ((await Notification.requestPermission()) !== "granted")
        throw Error("Allow notifications in your browser settings");
      let reg = await navigator.serviceWorker.ready,
        sub = await reg.pushManager.getSubscription();
      if (sub) {
        await post(api + "alerts", { remove: true, endpoint: sub.endpoint });
        await sub.unsubscribe();
        $("alerts").textContent = "Wicket alerts";
        return;
      }
      let { key } = await (await fetch(api + "push-key")).json();
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: key,
      });
      try {
        await post(api + "alerts", sub.toJSON());
      } catch (e) {
        await sub.unsubscribe();
        throw e;
      }
      $("alerts").textContent = "Alerts on";
      toast("Wicket alerts enabled");
    } catch (e) {
      toast(e.message);
    }
  };
}
