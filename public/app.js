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
function toast(x) {
  $("toast").textContent = x;
  $("toast").hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($("toast").hidden = true), 3500);
}
let dialog = document.querySelector("dialog"),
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
        : "<h2>Runs per over</h2>" +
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
      if (d.answer) $("answer").textContent = d.answer;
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
    ws.onclose = () => {
      $("status").textContent = "Reconnecting…";
      setTimeout(connect, 1300);
    };
    ws.onmessage = (e) => {
      let m = JSON.parse(e.data);
      if (m.type === "ball") {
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
        s = m.state;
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
render();
connect();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js");
