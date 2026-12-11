// The dashboard page, one self-contained HTML file: no build step, no outside requests. Texts in
// every language Recall knows; the page picks the one saved in the settings. The token arrives in
// the address after #, so it never reaches a server log
export const PAGE = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Recall</title>
<style>
  :root { --bg:#f6f5f2; --card:#fff; --ink:#1d1d1b; --soft:#6b6a66; --line:#e4e2dc; --accent:#2f5d50; --ok:#2f7d4f; --bad:#a33a2b; }
  @media (prefers-color-scheme: dark) { :root { --bg:#161615; --card:#1f1f1d; --ink:#ecebe6; --soft:#a3a29c; --line:#33332f; --accent:#7fb8a4; --ok:#7cc796; --bad:#e58a7c; } }
  * { box-sizing: border-box; }
  body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.5 system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { max-width:720px; margin:0 auto; padding:32px 20px 48px; }
  h1 { font-size:26px; margin:0 0 4px; }
  h2 { font-size:17px; margin:0 0 12px; }
  .sub { color:var(--soft); margin:0 0 24px; }
  .card { background:var(--card); border:1px solid var(--line); border-radius:12px; padding:20px; margin-bottom:16px; }
  label { display:block; font-weight:600; margin:14px 0 6px; }
  input[type=text], select { width:100%; padding:9px 11px; border:1px solid var(--line); border-radius:8px; background:var(--bg); color:var(--ink); font:inherit; }
  button { font:inherit; padding:8px 16px; border-radius:8px; border:1px solid var(--line); background:var(--card); color:var(--ink); cursor:pointer; }
  button.primary { background:var(--accent); border-color:var(--accent); color:#fff; }
  @media (prefers-color-scheme: dark) { button.primary { color:#10201b; } }
  button:disabled { opacity:.6; cursor:default; }
  .row { display:flex; align-items:center; justify-content:space-between; gap:12px; padding:10px 0; border-top:1px solid var(--line); }
  .row:first-of-type { border-top:0; }
  .muted { color:var(--soft); }
  .ok { color:var(--ok); }
  .bad { color:var(--bad); }
  code { font:13px/1.4 ui-monospace, Consolas, monospace; background:var(--bg); padding:2px 6px; border-radius:6px; word-break:break-all; }
  .actions { margin-top:16px; display:flex; gap:8px; flex-wrap:wrap; }
  .check { display:flex; gap:8px; align-items:center; font-weight:400; margin:6px 0; }
  #msg { min-height:24px; margin:0 0 16px; }
  footer { color:var(--soft); font-size:13px; margin-top:24px; }
</style>
</head>
<body>
<main>
  <h1>Recall</h1>
  <p class="sub" id="tagline"></p>
  <p id="msg" role="status"></p>
  <div id="app"></div>
  <footer id="foot"></footer>
</main>
<script>
"use strict";
var T = {
  en: {
    tagline: "A memory your AIs share with you, kept on this computer.",
    welcome: "Welcome",
    intro: "Recall gives your AI apps a memory that stays on your computer, in a folder you can open whenever you like.",
    where: "Where to keep the memory",
    lang: "Language of the pages",
    connectThese: "Connect Recall to these apps",
    noApps: "No AI app to connect was found. You can do it later from here.",
    start: "Start",
    working: "Working...",
    done: "Done. Close and reopen your AI apps: Recall will be there.",
    memory: "Memory",
    pages: function (n) { return n === 1 ? "1 page" : n + " pages"; },
    noMemory: "No memory in this folder yet: it will be created at the next start.",
    change: "Change folder",
    newFolder: "New folder (full path)",
    check: "Check",
    emptyThere: "This folder is empty. What should Recall do?",
    moveHere: "Move my memory here",
    startNew: "Start a new memory here",
    memoryThere: "There is already a memory in this folder: Recall will use that one.",
    useIt: "Use this memory",
    otherThere: "This folder holds other files. Pick an empty folder, or the folder of a memory.",
    confirm: "Confirm",
    cancel: "Cancel",
    moved: function (n) { return "Memory moved (" + n + " files). Close and reopen your AI apps."; },
    switched: "Done. Close and reopen your AI apps to use the new folder.",
    apps: "AI apps",
    connected: "Connected",
    notConnected: "Not connected",
    notFound: "Not found on this computer",
    connect: "Connect",
    disconnect: "Disconnect",
    restart: "Close and reopen the app to apply the change.",
    claude: "Claude",
    claudeDesktop: "Claude Desktop installs Recall as an extension:",
    download: "download recall.mcpb",
    claudeDesktop2: "then open it from Settings, Extensions. Leave the folder empty.",
    claudeCode: "Claude Code: run this once in a terminal.",
    copy: "Copy",
    copied: "Copied",
    address: "Address for developer tools",
    addressText: "Apps that connect to a URL can use this address while this window is open:",
    expired: "This page has expired. Open Recall again.",
    settings: "Settings file"
  },
  it: {
    tagline: "Una memoria che le tue IA condividono con te, sul tuo computer.",
    welcome: "Benvenuto",
    intro: "Recall dà alle tue app di IA una memoria che resta sul tuo computer, in una cartella che puoi aprire quando vuoi.",
    where: "Dove tenere la memoria",
    lang: "Lingua delle pagine",
    connectThese: "Collega Recall a queste app",
    noApps: "Non ho trovato app di IA da collegare. Potrai farlo più tardi da qui.",
    start: "Inizia",
    working: "Un momento...",
    done: "Fatto. Chiudi e riapri le tue app di IA: Recall sarà lì.",
    memory: "Memoria",
    pages: function (n) { return n === 1 ? "1 pagina" : n + " pagine"; },
    noMemory: "In questa cartella non c'è ancora una memoria: verrà creata al prossimo avvio.",
    change: "Cambia cartella",
    newFolder: "Nuova cartella (percorso completo)",
    check: "Controlla",
    emptyThere: "Questa cartella è vuota. Cosa deve fare Recall?",
    moveHere: "Sposta qui la mia memoria",
    startNew: "Inizia qui una memoria nuova",
    memoryThere: "In questa cartella c'è già una memoria: Recall userà quella.",
    useIt: "Usa questa memoria",
    otherThere: "Questa cartella contiene altri file. Scegli una cartella vuota, o la cartella di una memoria.",
    confirm: "Conferma",
    cancel: "Annulla",
    moved: function (n) { return "Memoria spostata (" + n + " file). Chiudi e riapri le tue app di IA."; },
    switched: "Fatto. Chiudi e riapri le tue app di IA per usare la nuova cartella.",
    apps: "App di IA",
    connected: "Collegata",
    notConnected: "Non collegata",
    notFound: "Non trovata su questo computer",
    connect: "Collega",
    disconnect: "Scollega",
    restart: "Chiudi e riapri l'app per applicare la modifica.",
    claude: "Claude",
    claudeDesktop: "Claude Desktop installa Recall come estensione:",
    download: "scarica recall.mcpb",
    claudeDesktop2: "poi aprilo da Impostazioni, Estensioni. Lascia vuota la cartella.",
    claudeCode: "Claude Code: esegui questo comando una volta in un terminale.",
    copy: "Copia",
    copied: "Copiato",
    address: "Indirizzo per gli strumenti da sviluppatore",
    addressText: "Le app che si collegano a un indirizzo possono usare questo, finché questa finestra è aperta:",
    expired: "Questa pagina è scaduta. Riapri Recall.",
    settings: "File delle impostazioni"
  }
};

var token = (location.hash.match(/t=([0-9a-f]+)/) || [])[1] || sessionStorage.getItem("recall-token") || "";
if (token) { sessionStorage.setItem("recall-token", token); history.replaceState(null, "", location.pathname); }
var S = null;
var L = T.en;

function el(tag, props, kids) {
  var e = document.createElement(tag);
  if (props) Object.keys(props).forEach(function (k) {
    if (k === "text") e.textContent = props[k];
    else if (k === "on") Object.keys(props.on).forEach(function (ev) { e.addEventListener(ev, props.on[ev]); });
    else if (k in e) e[k] = props[k];
    else e.setAttribute(k, props[k]);
  });
  (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
  return e;
}

function say(text, kind) {
  var m = document.getElementById("msg");
  m.textContent = text || "";
  m.className = kind || "";
}

function api(method, path, data) {
  return fetch(path, {
    method: method,
    headers: { "content-type": "application/json", "x-recall-token": token },
    body: data ? JSON.stringify(data) : undefined
  }).then(function (r) {
    return r.json().then(function (j) {
      if (r.status === 401) throw new Error(L.expired);
      if (!r.ok) throw new Error(j.error || r.statusText);
      return j;
    });
  });
}

function busy(button, on) {
  button.disabled = on;
  if (on) { button.dataset.label = button.textContent; button.textContent = L.working; }
  else if (button.dataset.label) button.textContent = button.dataset.label;
}

function langSelect(value) {
  return el("select", { id: "lang" }, S.langs.map(function (l) { return el("option", { value: l.id, text: l.name, selected: l.id === value }); }));
}

function welcome() {
  var found = S.apps.filter(function (a) { return a.installed; });
  var folder = el("input", { type: "text", value: S.kb, id: "folder" });
  var lang = langSelect(S.lang);
  var checks = found.map(function (a) {
    var c = el("input", { type: "checkbox", checked: true, value: a.id });
    return el("label", { className: "check" }, [c, a.name]);
  });
  var go = el("button", { className: "primary", text: L.start });
  go.addEventListener("click", function () {
    busy(go, true);
    say("");
    api("POST", "/api/memory", { kb: folder.value, lang: lang.value, mode: "new" })
      .then(function () {
        var ids = checks.filter(function (l) { return l.firstChild.checked; }).map(function (l) { return l.firstChild.value; });
        return ids.reduce(function (p, id) { return p.then(function () { return api("POST", "/api/apps", { id: id, connect: true }); }); }, Promise.resolve());
      })
      .then(function () { say(L.done, "ok"); return load(); })
      .catch(function (e) { busy(go, false); say(e.message, "bad"); });
  });
  return el("div", { className: "card" }, [
    el("h2", { text: L.welcome }),
    el("p", { text: L.intro }),
    el("label", { for: "folder", text: L.where }), folder,
    el("label", { for: "lang", text: L.lang }), lang,
    el("label", { text: L.connectThese }),
    found.length ? el("div", null, checks) : el("p", { className: "muted", text: L.noApps }),
    el("div", { className: "actions" }, [go])
  ]);
}

function memoryCard() {
  var box = el("div");
  var info = S.memory.folder === "memory" ? L.pages(S.memory.pages) : L.noMemory;
  var lang = langSelect(S.lang);
  lang.addEventListener("change", function () {
    api("POST", "/api/memory", { kb: S.kb, lang: lang.value }).then(load).catch(function (e) { say(e.message, "bad"); });
  });
  var changeBtn = el("button", { text: L.change });
  changeBtn.addEventListener("click", function () { changeBtn.hidden = true; box.appendChild(changer(function () { changeBtn.hidden = false; })); });
  return el("div", { className: "card" }, [
    el("h2", { text: L.memory }),
    el("p", null, [el("code", { text: S.kb })]),
    el("p", { className: "muted", text: info }),
    el("label", { for: "lang", text: L.lang }), lang,
    el("div", { className: "actions" }, [changeBtn]),
    box
  ]);
}

function changer(close) {
  var wrap = el("div");
  var input = el("input", { type: "text", id: "newfolder", value: "" });
  var result = el("div");
  var checkBtn = el("button", { text: L.check });
  var cancel = el("button", { text: L.cancel });
  cancel.addEventListener("click", function () { wrap.remove(); close(); });
  function apply(mode, button) {
    busy(button, true);
    api("POST", "/api/memory", { kb: input.value, lang: S.lang, mode: mode })
      .then(function (r) { say(mode === "move" ? L.moved(r.moved) : L.switched, "ok"); return load(); })
      .catch(function (e) { busy(button, false); say(e.message, "bad"); });
  }
  checkBtn.addEventListener("click", function () {
    result.textContent = "";
    api("GET", "/api/folder?path=" + encodeURIComponent(input.value)).then(function (r) {
      if (r.folder === "other") { result.appendChild(el("p", { className: "bad", text: L.otherThere })); return; }
      if (r.folder === "memory") {
        var use = el("button", { className: "primary", text: L.useIt });
        use.addEventListener("click", function () { apply("new", use); });
        result.appendChild(el("p", { text: L.memoryThere }));
        result.appendChild(el("div", { className: "actions" }, [use]));
        return;
      }
      var hasMemory = S.memory.folder === "memory";
      var move = el("input", { type: "radio", name: "mode", value: "move", checked: hasMemory, disabled: !hasMemory });
      var fresh = el("input", { type: "radio", name: "mode", value: "new", checked: !hasMemory });
      var ok = el("button", { className: "primary", text: L.confirm });
      ok.addEventListener("click", function () { apply(move.checked ? "move" : "new", ok); });
      result.appendChild(el("p", { text: L.emptyThere }));
      result.appendChild(el("label", { className: "check" }, [move, L.moveHere]));
      result.appendChild(el("label", { className: "check" }, [fresh, L.startNew]));
      result.appendChild(el("div", { className: "actions" }, [ok]));
    }).catch(function (e) { say(e.message, "bad"); });
  });
  wrap.appendChild(el("label", { for: "newfolder", text: L.newFolder }));
  wrap.appendChild(input);
  wrap.appendChild(el("div", { className: "actions" }, [checkBtn, cancel]));
  wrap.appendChild(result);
  return wrap;
}

function appsCard() {
  var rows = S.apps.map(function (a) {
    var status = !a.installed ? el("span", { className: "muted", text: L.notFound })
      : el("span", { className: a.connected ? "ok" : "muted", text: a.connected ? L.connected : L.notConnected });
    var right = [status];
    if (a.installed) {
      var b = el("button", { text: a.connected ? L.disconnect : L.connect });
      b.addEventListener("click", function () {
        busy(b, true);
        api("POST", "/api/apps", { id: a.id, connect: !a.connected })
          .then(function (r) {
            var out = r[a.id] || "";
            if (out.indexOf("error") === 0) throw new Error(out.slice(7));
            say(L.restart, "ok");
            return load();
          })
          .catch(function (e) { busy(b, false); say(e.message, "bad"); });
      });
      right.push(b);
    }
    return el("div", { className: "row" }, [el("span", { text: a.name }), el("span", { className: "actions", style: "margin:0;align-items:center" }, right)]);
  });
  return el("div", { className: "card" }, [el("h2", { text: L.apps })].concat(rows));
}

function claudeCard() {
  var copy = el("button", { text: L.copy });
  copy.addEventListener("click", function () {
    navigator.clipboard.writeText(S.claudeCode).then(function () { copy.textContent = L.copied; });
  });
  return el("div", { className: "card" }, [
    el("h2", { text: L.claude }),
    el("p", null, [L.claudeDesktop + " ", el("a", { href: "https://github.com/GiovanniMenzano/recall/releases/latest/download/recall.mcpb", text: L.download, target: "_blank", rel: "noopener" }), ", " + L.claudeDesktop2]),
    el("p", { text: L.claudeCode }),
    el("p", null, [el("code", { text: S.claudeCode })]),
    el("div", { className: "actions" }, [copy])
  ]);
}

function addressCard() {
  return el("div", { className: "card" }, [
    el("h2", { text: L.address }),
    el("p", { className: "muted", text: L.addressText }),
    el("p", null, [el("code", { text: S.mcpUrl })])
  ]);
}

function render() {
  L = T[S.lang] || T.en;
  document.documentElement.lang = S.lang;
  document.getElementById("tagline").textContent = L.tagline;
  var app = document.getElementById("app");
  app.textContent = "";
  if (!S.configured) app.appendChild(welcome());
  else [memoryCard(), appsCard(), claudeCard(), addressCard()].forEach(function (c) { app.appendChild(c); });
  document.getElementById("foot").textContent = "Recall " + S.version + "  ·  " + L.settings + ": " + S.settingsFile;
}

function load() {
  return api("GET", "/api/state").then(function (s) { S = s; render(); });
}

load().catch(function (e) { say(e.message, "bad"); });
</script>
</body>
</html>
`;
