// The dashboard page, one self-contained HTML file: no build step, no outside requests. Texts in
// every language Recall knows; the page picks the one saved in the settings. The token arrives in
// the address after #, so it never reaches a server log. Three views in one page: the dashboard
// (graph in the middle, numbers left, activity right), the settings (laid out like Obsidian's) and
// the welcome on first start. force-graph is inlined, so the page works offline
import { FORCE_GRAPH } from "./vendor/force-graph.js";

export const PAGE = `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>Recall</title>
<style>
  :root {
    --bg:#ffffff; --side:#f5f6f5; --hover:#eceeed; --line:#e2e4e3; --ink:#1f2321; --soft:#646a67;
    --field:#ffffff; --field-line:#cfd3d1; --control-line:#8a908d; --accent:#2b6e5f; --accent-ink:#ffffff; --accent-soft:#e3efeb;
    --bad:#b3261e; --bad-soft:#fbeae8; --code:#f2f3f2; --shadow:0 6px 24px rgba(20,30,25,.16);
    --edge:rgba(31,35,33,.28); --edge-dim:rgba(31,35,33,.08); --k-memory:#2b6e5f; --k-wiki:#5b82b5; --k-journal:#a0701c; --k-raw:#8a8f8c; --k-other:#7a6a9a;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg:#1e1f1f; --side:#262827; --hover:#313433; --line:#363938; --ink:#e3e5e4; --soft:#9da3a0;
      --field:#2b2d2c; --field-line:#444847; --control-line:#7a7f7c; --accent:#6cc0a9; --accent-ink:#0f2621; --accent-soft:#23332e;
      --bad:#f08b80; --bad-soft:#3a2523; --code:#2a2c2b; --shadow:0 6px 24px rgba(0,0,0,.5);
      --edge:rgba(227,229,228,.28); --edge-dim:rgba(227,229,228,.08); --k-memory:#6cc0a9; --k-wiki:#8fb0d6; --k-journal:#d9a957; --k-raw:#8d9390; --k-other:#b3a6d1;
    }
  }
  * { box-sizing:border-box; }
  html, body { height:100%; }
  body { margin:0; background:var(--bg); color:var(--ink); font:15px/1.5 system-ui, -apple-system, "Segoe UI Variable Text", "Segoe UI", Roboto, sans-serif; -webkit-font-smoothing:antialiased; }
  ::selection { background:var(--accent); color:var(--accent-ink); }
  :focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
  .shell { display:flex; min-height:100%; }
  aside { flex:none; width:232px; background:var(--side); border-right:1px solid var(--line); padding:20px 12px; }
  .brand { padding:0 10px 18px; }
  .brand b { display:block; font-size:17px; font-weight:650; }
  .brand span { color:var(--soft); font-size:13px; }
  nav button { display:block; width:100%; text-align:left; font:inherit; font-size:14px; color:var(--ink); background:none; border:0; border-radius:6px; padding:6px 10px; margin:1px 0; cursor:pointer; }
  nav button:hover { background:var(--hover); }
  nav button[aria-current=page] { background:var(--accent-soft); color:var(--ink); font-weight:600; }
  main { flex:1; min-width:0; padding:36px 48px 64px; }
  .page { max-width:760px; }
  h1 { font-size:22px; font-weight:650; margin:0 0 6px; }
  .lead { color:var(--soft); margin:0 0 20px; max-width:62ch; text-wrap:pretty; }
  h2 { font-size:15px; font-weight:650; margin:32px 0 0; padding-bottom:8px; border-bottom:1px solid var(--line); }
  .item { display:flex; align-items:center; gap:24px; padding:16px 0; border-bottom:1px solid var(--line); }
  .item .info { flex:1; min-width:0; }
  .item .name { font-weight:550; }
  .item .desc { color:var(--soft); font-size:13.5px; margin-top:2px; }
  .item .ctl { flex:none; display:flex; align-items:center; gap:8px; }
  .item.stack { flex-direction:column; align-items:stretch; gap:12px; }
  .item.off .name { color:var(--soft); font-weight:400; }
  .path { font-size:14px; word-break:break-all; margin-top:2px; }
  .sub { padding:4px 0 16px; border-bottom:1px solid var(--line); }
  .sub .item { border-bottom:0; padding:10px 0; }
  .sub .item + .item { border-top:1px solid var(--line); }
  button.btn, a.btn { font:inherit; font-size:14px; line-height:20px; padding:6px 14px; border-radius:6px; border:1px solid var(--field-line); background:var(--field); color:var(--ink); cursor:pointer; text-decoration:none; white-space:nowrap; display:inline-block; }
  button.btn:hover, a.btn:hover { background:var(--hover); }
  button.btn.primary { background:var(--accent); border-color:var(--accent); color:var(--accent-ink); font-weight:600; }
  button.btn.primary:hover { filter:brightness(1.08); }
  button.btn:disabled { opacity:.55; cursor:default; filter:none; }
  input[type=text], select { font:inherit; font-size:14px; color:var(--ink); background:var(--field); border:1px solid var(--control-line); border-radius:6px; padding:6px 10px; }
  input[type=text] { width:100%; }
  ::placeholder { color:var(--soft); opacity:1; }
  select { padding-right:28px; }
  .switch { position:relative; width:40px; height:22px; flex:none; border-radius:11px; border:0; padding:0; background:var(--control-line); cursor:pointer; transition:background .18s ease-out; }
  .switch::after { content:""; position:absolute; left:3px; top:3px; width:16px; height:16px; border-radius:50%; background:#fff; box-shadow:0 1px 2px rgba(0,0,0,.25); transition:transform .18s ease-out; }
  .switch[aria-checked=true] { background:var(--accent); }
  .switch[aria-checked=true]::after { transform:translateX(18px); }
  .switch:disabled { opacity:.55; cursor:default; }
  .radio { display:flex; gap:10px; align-items:flex-start; padding:6px 0; cursor:pointer; }
  .radio input { margin:4px 0 0; accent-color:var(--accent); }
  .radio small { display:block; color:var(--soft); font-size:13px; }
  code { font:13px/1.5 ui-monospace, "Cascadia Mono", Consolas, monospace; background:var(--code); border:1px solid var(--line); border-radius:6px; padding:8px 10px; display:block; word-break:break-all; }
  .row-actions { display:flex; gap:8px; flex-wrap:wrap; }
  .note { font-size:13.5px; padding:10px 12px; border-radius:6px; background:var(--accent-soft); }
  .note.bad { background:var(--bad-soft); color:var(--bad); }
  .welcome-go { padding-top:24px; display:flex; gap:12px; align-items:center; }
  #toast { position:fixed; right:24px; bottom:24px; max-width:420px; padding:12px 16px; border-radius:8px; background:var(--ink); color:var(--bg); box-shadow:var(--shadow); font-size:14px; opacity:0; transform:translateY(8px); transition:opacity .2s ease-out, transform .2s ease-out; pointer-events:none; }
  #toast.show { opacity:1; transform:none; }
  #toast.bad { background:var(--bad); color:var(--bg); }
  #toast.show.act { pointer-events:auto; display:flex; align-items:center; gap:14px; }
  #toast button { font:inherit; font-weight:600; color:inherit; background:none; border:1px solid currentColor; border-radius:6px; padding:3px 10px; cursor:pointer; }
  .hidden { display:none !important; }
  .back { display:block; width:100%; text-align:left; font:inherit; font-size:14px; color:var(--accent); background:none; border:0; border-radius:6px; padding:6px 10px; margin:0 0 12px; cursor:pointer; }
  .back:hover { background:var(--hover); }
  /* Dashboard view */
  #dash { display:flex; flex-direction:column; height:100%; }
  #dash > header { display:flex; align-items:center; gap:16px; height:48px; padding:0 16px; border-bottom:1px solid var(--line); flex:none; }
  #dash > header b { font-size:16px; font-weight:650; }
  .search { position:relative; flex:0 1 320px; }
  .search input { width:100%; }
  .results { position:absolute; top:calc(100% + 4px); left:0; right:0; z-index:5; background:var(--field); border:1px solid var(--field-line); border-radius:6px; box-shadow:var(--shadow); padding:4px; }
  .results [role=option], .results p { font-size:14px; color:var(--ink); border-radius:4px; padding:5px 8px; margin:0; cursor:pointer; }
  .results [role=option]:hover, .results .on { background:var(--hover); }
  .results p { color:var(--soft); cursor:default; }
  #dash > header .btn { margin-left:auto; }
  #dash > header .ver { color:var(--soft); font-size:13px; margin-left:-8px; white-space:nowrap; }
  #dash > header .upd { font-size:13px; white-space:nowrap; }
  #dash > header .upd:disabled { color:var(--soft); cursor:default; }
  #updbar { position:fixed; z-index:30; display:flex; flex-wrap:wrap; align-items:center; gap:8px 12px; width:max-content; max-width:min(440px, calc(100% - 16px)); padding:10px 14px; border-radius:8px; background:var(--ink); color:var(--bg); box-shadow:var(--shadow); font-size:14px; }
  #updbar.bad, #downbar { background:var(--bad); color:var(--bg); }
  #downbar { position:fixed; top:8px; left:50%; transform:translateX(-50%); z-index:31; max-width:calc(100% - 32px); padding:8px 16px; border-radius:8px; box-shadow:var(--shadow); font-size:14px; }
  .cols { flex:1; display:grid; grid-template-columns:236px minmax(0,1fr) 300px; min-height:0; }
  .col { background:var(--side); padding:16px 14px; overflow:auto; font-size:14px; }
  .col.left { border-right:1px solid var(--line); }
  .col.right { border-left:1px solid var(--line); }
  .col h2 { font-size:12.5px; font-weight:600; color:var(--soft); margin:18px 0 6px; padding:0; border:0; }
  .col h2:first-child { margin-top:0; }
  .num { display:flex; justify-content:space-between; align-items:baseline; padding:5px 0; border-bottom:1px solid var(--line); }
  .num strong { font-size:16px; font-weight:650; font-variant-numeric:tabular-nums; }
  button.num, button.row { width:100%; font:inherit; color:inherit; text-align:left; background:none; border-width:0 0 1px; border-radius:0; cursor:pointer; }
  button.row { border:0; }
  button.num[aria-current=true] .lbl > span { color:var(--accent); font-weight:650; }
  .num .lbl { display:flex; flex-direction:column; gap:1px; }
  .num small { font-size:12.5px; color:var(--soft); line-height:1.35; }
  button.num:hover .lbl > span, button.row:hover span:first-child { text-decoration:underline; text-underline-offset:2px; }
  button.more { padding:4px 0; }
  .entries { list-style:none; margin:0 0 6px; padding:0; }
  .entries li { padding:5px 0; border-bottom:1px solid var(--line); line-height:1.45; }
  .entries .when { display:block; font-size:12.5px; color:var(--soft); }
  .col h2 .linkish { font-weight:600; color:var(--ink); }
  .row { display:flex; justify-content:space-between; gap:8px; padding:4px 0; }
  .row span:last-child, .more { color:var(--soft); font-variant-numeric:tabular-nums; }
  .more { padding:4px 0; }
  .linkish { font:inherit; color:var(--ink); background:none; border:0; padding:0; cursor:pointer; text-align:left; text-decoration:underline; text-decoration-color:var(--soft); text-underline-offset:2px; }
  .linkish:hover { text-decoration-color:var(--ink); }
  .app { display:flex; align-items:center; gap:8px; padding:4px 0; }
  .dot { width:8px; height:8px; border-radius:50%; background:var(--accent); flex:none; }
  .dot.off { background:transparent; border:1.5px solid var(--soft); }
  .app.off { color:var(--soft); }
  .stage { position:relative; min-width:0; min-height:0; overflow:hidden; }
  #graph:focus-visible { outline-offset:-3px; }
  #graph { position:absolute; inset:0; }
  .top { position:absolute; left:14px; right:14px; top:8px; display:flex; flex-wrap:wrap; justify-content:space-between; align-items:flex-start; gap:4px 12px; pointer-events:none; }
  .caption .help { display:block; font-size:12.5px; margin-top:2px; }
  .caption { flex:1 1 240px; min-width:0; padding-top:4px; color:var(--soft); font-size:13px; text-wrap:pretty; }
  .legend { flex:none; margin-left:auto; display:flex; flex-wrap:wrap; justify-content:flex-end; gap:4px; color:var(--soft); font-size:12.5px; }
  .legend button { pointer-events:auto; font:inherit; color:inherit; background:none; border:0; border-radius:6px; padding:3px 6px; cursor:pointer; }
  .legend button:hover { background:var(--hover); color:var(--ink); }
  .legend button[aria-pressed=false] { text-decoration:line-through; }
  .legend button[aria-pressed=false] i { background:transparent !important; box-shadow:inset 0 0 0 1.5px var(--soft); }
  .legend i { display:inline-block; width:8px; height:8px; border-radius:50%; margin-right:5px; vertical-align:middle; }
  .bottom { position:absolute; left:14px; bottom:14px; display:flex; flex-wrap:wrap; align-items:center; gap:8px 14px; }
  .near { display:flex; align-items:center; gap:7px; font-size:13px; cursor:pointer; }
  .near input { margin:0; accent-color:var(--accent); }
  .modes { display:flex; border:1px solid var(--field-line); border-radius:7px; overflow:hidden; background:var(--field); }
  .modes button { font:inherit; font-size:13px; border:0; background:none; color:var(--ink); padding:5px 12px; cursor:pointer; }
  .modes button + button { border-left:1px solid var(--field-line); }
  .modes button[aria-pressed=true] { background:var(--accent-soft); font-weight:600; }
  .fit { position:absolute; right:14px; bottom:14px; font-size:13px; padding:5px 12px; }
  .list { position:absolute; inset:44px 0 56px; overflow:auto; padding:0 14px; }
  .list button { display:flex; gap:8px; align-items:center; width:100%; text-align:left; font:inherit; font-size:14px; color:var(--ink); background:none; border:0; border-bottom:1px solid var(--line); padding:7px 4px; cursor:pointer; }
  .list button:hover { background:var(--hover); }
  .list .dot { background:var(--k); }
  .empty { position:absolute; inset:0; display:flex; flex-direction:column; align-items:center; justify-content:center; text-align:center; padding:24px; color:var(--soft); }
  .empty b { color:var(--ink); font-size:16px; margin-bottom:6px; }
  .change { padding:7px 0; border-bottom:1px solid var(--line); }
  .change .who { font-weight:550; }
  .change .what { color:var(--soft); }
  .care { display:flex; gap:8px; align-items:baseline; width:100%; text-align:left; font:inherit; font-size:14px; color:var(--ink); background:none; border:0; border-bottom:1px solid var(--line); padding:6px 0; cursor:pointer; }
  .care:hover { background:var(--hover); }
  .care strong { font-variant-numeric:tabular-nums; min-width:1.4em; }
  .care.bad { color:var(--bad); }
  .care.quiet { color:var(--soft); cursor:default; }
  .care.quiet:hover { background:none; }
  .panel-head { display:flex; justify-content:space-between; align-items:flex-start; gap:8px; }
  .panel-head h3 { font-size:17px; margin:0 0 2px; word-break:break-word; }
  .panel-head h3:focus { outline:none; }
  .meta { color:var(--soft); }
  .file { color:var(--soft); font-size:12.5px; margin:6px 0 4px; overflow-wrap:anywhere; }
  .links { display:flex; flex-direction:column; align-items:flex-start; gap:4px; }
  .excerpt { color:var(--soft); border-top:1px solid var(--line); padding-top:10px; margin-top:12px; white-space:pre-line; overflow-wrap:anywhere; }
  .issue { margin-top:12px; padding:10px 12px; border-radius:6px; background:var(--accent-soft); }
  .issue.bad { background:var(--bad-soft); color:var(--bad); }
  .issue .btn { margin-top:8px; }
  .acts { display:flex; gap:8px; margin-top:12px; flex-wrap:wrap; }
  .sr { position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }
  @media (max-width: 900px) {
    .cols { display:flex; flex-direction:column; overflow:auto; }
    .stage { flex:none; height:62vh; }
    .col.right { order:2; border:0; border-top:1px solid var(--line); overflow:visible; }
    .col.left { order:3; border:0; border-top:1px solid var(--line); overflow:visible; }
    .top { flex-direction:column; gap:2px; right:150px; }
    .caption { flex:none; }
    .legend { justify-content:flex-start; margin-left:-6px; }
    .fit { top:8px; bottom:auto; }
  }
  @media (max-width: 720px) {
    .shell { flex-direction:column; }
    aside { width:auto; border-right:0; border-bottom:1px solid var(--line); padding:14px 12px 8px; }
    .brand { padding:0 6px 10px; display:flex; gap:10px; align-items:baseline; }
    nav { display:flex; gap:4px; overflow-x:auto; }
    nav button { width:auto; white-space:nowrap; }
    main { padding:24px 18px 48px; }
    .item { flex-wrap:wrap; gap:12px; }
    .item .ctl { width:100%; }
    .item:has(.switch) { flex-wrap:nowrap; }
    .item:has(.switch) .ctl { width:auto; }
    #toast { left:16px; right:16px; bottom:16px; max-width:none; }
    /* The search gets its own row; the version and "What's new" stay in the settings */
    #dash > header { flex-wrap:wrap; height:auto; padding:8px 16px; row-gap:8px; }
    #dash > header .search { order:3; flex:1 1 100%; }
    #dash > header .ver, #dash > header #news { display:none !important; }
  }
  @media (prefers-reduced-motion: reduce) { * { transition:none !important; } }
</style>
</head>
<body>
<div id="dash" class="hidden">
  <header>
    <b>Recall</b>
    <span class="ver" id="ver"></span>
    <button type="button" class="linkish upd hidden" id="update"></button>
    <a class="linkish upd hidden" id="news" target="_blank" rel="noopener"></a>
    <div class="search"><input type="text" id="search" autocomplete="off" spellcheck="false" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="results"><div class="results hidden" id="results" role="listbox"></div></div>
    <button type="button" class="btn" id="to-settings"></button>
  </header>
  <div class="cols">
    <div class="col left" id="left"></div>
    <div class="stage" id="stage">
      <div id="graph" tabindex="0" role="application"></div>
      <div class="list hidden" id="list"></div>
      <div class="empty hidden" id="empty"></div>
      <div class="top"><div class="caption" id="caption"></div><div class="legend" id="legend"></div></div>
      <div class="bottom">
        <div class="modes" id="modes"></div>
        <label class="near hidden" id="near-label"><input type="checkbox" id="near"><span id="near-text"></span></label>
      </div>
      <button type="button" class="btn fit hidden" id="fit"></button>
    </div>
    <div class="col right" id="right"></div>
  </div>
  <div class="sr" id="live" aria-live="polite"></div>
</div>
<div class="shell hidden" id="shell">
  <aside id="side">
    <div class="brand"><b>Recall</b><span id="version"></span></div>
    <button type="button" class="back hidden" id="back"></button>
    <nav id="nav" aria-label="Sections"></nav>
  </aside>
  <main><div class="page" id="app"></div></main>
</div>
<div id="toast" role="status" aria-live="polite"></div>
<div id="updbar" class="hidden" role="status"></div>
<div id="downbar" class="hidden" role="alert"></div>
<script>${FORCE_GRAPH.replace(/<\/script/gi, "<\\/script")}</script>
<script>
"use strict";
var T = {
  en: {
    sections: { memory: "Memory", dash: "Dashboard", apps: "Connected apps", dev: "For developers" },
    version: function (v) { return "Version " + v; },
    welcome: "Welcome to Recall",
    welcomeLead: "Recall gives your AI apps a memory that stays on this computer, in a folder of text pages you can open whenever you like.",
    where: "Memory folder",
    whereDesc: "Where Recall keeps the pages. An empty folder, or the folder of an existing memory.",
    lang: "Recall's language",
    langDesc: "The language of this dashboard and of the new pages Recall writes.",
    connectThese: "Apps to connect",
    connectDesc: "Recall adds itself to the settings of these apps, so they can read and write the memory. You can remove it whenever you like.",
    desktopWelcome: "Claude Desktop opens and asks you to confirm the extension.",
    noApps: "No AI app found on this computer. You can connect one later from here.",
    start: "Start",
    working: "Working...",
    done: function (names, desktop, failed) {
      return (names.length ? "Done. Recall is connected to " + joinNames(names, "and") + ": close and reopen them to use it." : "Done. Your memory is ready: connect an AI app from Settings.")
        + (desktop ? " In Claude Desktop, confirm the extension." : "")
        + (failed.length ? " Could not connect " + joinNames(failed, "and") + ": try again from Settings, Connected apps." : "");
    },
    memoryLead: "Your memory is a folder of text pages. Your AI apps read it and add to it; you can open, edit or move it whenever you like.",
    folder: "Memory folder",
    pages: function (n) { return n === 1 ? "1 page" : n + " pages"; },
    noMemory: "No memory here yet: Recall creates it at the next start.",
    open: "Open",
    change: "Change",
    newFolder: "New folder",
    newFolderDesc: "Paste the full path, for example C:\\\\Users\\\\you\\\\Documents\\\\Recall.",
    check: "Check",
    cancel: "Cancel",
    emptyThere: "This folder is empty.",
    moveHere: "Move my memory here",
    moveHereDesc: "The pages move to the new folder and leave the old one.",
    startNew: "Start a new memory here",
    startNewDesc: "The current memory stays where it is, untouched.",
    memoryThere: "This folder already holds a memory: Recall will use that one.",
    useIt: "Use this memory",
    otherThere: "This folder holds other files. Pick an empty folder, or the folder of a memory.",
    confirm: "Confirm",
    moved: function (n) { return "Memory moved (" + n + " files). Close and reopen your AI apps."; },
    switched: "Folder changed. Close and reopen your AI apps to use it.",
    langSaved: "Language saved: this dashboard and new pages use it.",
    appsLead: "Connected apps can read and write your memory. After a change, close and reopen the app.",
    connected: "Connected",
    notConnected: "Not connected",
    notFound: "Not installed on this computer",
    connectedNow: function (n) { return n + " connected. Close and reopen it to apply the change."; },
    disconnectedNow: function (n) { return n + " disconnected. Close and reopen it to apply the change."; },
    desktop: "Claude Desktop",
    desktopDesc: "Recall downloads the extension and opens it, then Claude Desktop asks you to install it. Leave the folder field empty.",
    install: "Install in Claude Desktop",
    download: "Download the file",
    desktopOpened: function (f) { return "Extension opened. If Claude Desktop does not ask to install it, drag " + f + " into its Settings, Extensions."; },
    code: "Claude Code",
    codeDesc: "Run this command once in a terminal.",
    copy: "Copy",
    copied: "Copied",
    devLead: "Details for tools that connect to Recall by address, and for troubleshooting.",
    address: "MCP address",
    addressDesc: "Apps that connect to a URL can use this address while Recall is open.",
    settings: "Settings file",
    settingsDesc: "Where Recall saves the folder and the language. Every app reads it from here.",
    expired: "This page has expired. Open Recall again to get a new one.",
    closed: "Recall is closed, so this page cannot change anything. Open Recall again, then reload the page.",
    toSettings: "Settings",
    toDash: "Back to the dashboard",
    search: "Find a page",
    inMemory: "In your memory",
    num: { pages: "Pages", decisions: "Decisions", ideas: "Ideas", todo: "To do" },
    hints: { decisions: "The choices you made, which the AIs must respect", ideas: "Proposals saved but not decided yet" },
    noResults: "No page with this name",
    noEntries: { decisions: "No decisions saved yet.", ideas: "No open ideas.", todo: "Nothing left to do." },
    fewer: "Show fewer",
    topics: "Topics",
    andMore: function (n) { return "and " + n + " more"; },
    appsUsing: "AI apps using the memory",
    notLinked: function (n) { return n + ", not connected"; },
    graphLabel: "Graph of the memory pages. Arrow keys move along the links, Enter opens the page.",
    modes: { overview: "Overview", list: "List" },
    nearby: "Only nearby pages",
    nearbyHelp: "Click a dot to see only that page and the ones it links with. Close it to see them all again.",
    showing: { all: function (n) { return "All pages, " + n; }, near: function (name) { return "Pages near " + name; }, sel: function (name, n) { return n ? name + " and " + (n === 1 ? "1 linked page" : n + " linked pages") : name + ", no links"; }, out: function (name) { return name + " is not in the graph"; }, some: function (n, all) { return n + " of " + all + " pages"; } },
    loading: "Loading...",
    legendLabel: "Show or hide a kind of page",
    types: { project: "project", concept: "concept", person: "person", place: "place", event: "event", index: "index", overview: "overview" },
    fit: "Reset view",
    kinds: { memory: "General", wiki: "Topics", journal: "Journal", raw: "Imported sources", other: "Other" },
    graphHelp: "Each dot is a page, lines are links. Click a dot to open it.",
    kindOf: { memory: "General", wiki: "Topic", journal: "Journal", raw: "Source", other: "Page" },
    announce: function (name, n) { return name + ", " + (n === 1 ? "1 link" : n + " links"); },
    emptyTitle: "Pages appear here when an AI saves something",
    emptyHow: "Ask one of your AI apps to remember something about you, then come back.",
    recent: "Recent changes",
    noRecent: "Nothing saved yet.",
    you: "You",
    fromDash: "You, from the dashboard",
    did: { memory: function (n) { return n > 1 ? "saved " + n + " entries in" : "saved an entry in"; }, edit: function () { return "changed"; }, other: function () { return "updated"; } },
    today: "today", yesterday: "yesterday",
    care: "Needs care",
    careKinds: { secret: "secrets to remove", "broken-link": "broken links", orphan: "pages without links", "old-idea": "ideas waiting more than 30 days", "to-ingest": "sources to ingest", stale: "pages not updated for 6 months" },
    otherProblems: "other format problems: ask an AI to run maintenance",
    nothingToFix: "Nothing to fix.",
    concerned: "Pages concerned",
    back: "Back",
    close: "Close",
    created: function (d) { return "created " + d; },
    updated: function (d) { return "updated " + d; },
    linksOut: "Links to",
    linksIn: "Linked from",
    none: "none",
    openFile: "Open the file",
    issueText: { secret: "This page holds something that looks like a password or a key. Open it and delete it.", "broken-link": function (t) { return "A link points to " + t + ", a page that does not exist."; }, orphan: "No other page links here.", stale: "Not updated for over 6 months: check it is still true.", "old-idea": function (t) { return "An idea waiting for more than 30 days: " + t.replace(/^[^:]*: ([*][*][^*]+[*][*]: )?/, "").replace(/[.]$/, "") + ". Ask an AI to turn it into a decision or a to-do, or to drop it."; }, "to-ingest": "A source not processed yet. Ask an AI to ingest it." },
    dismiss: { secret: "Not a secret", "broken-link": "It's fine", orphan: "It's fine", stale: "Still true" },
    dismissed: "Done. Maintenance will not report it again.",
    dismissNote: "Recall notes it in the page, so no AI reports it again.",
    undo: "Undo",
    undone: "Undone. The page is as it was.",
    graphStart: "Open the graph on",
    graphStartDesc: "What the graph shows when you open the dashboard.",
    startAll: "Overview", startLast: "Last changed page",
    saved: "Saved.",
    checkUpdates: "Check for updates",
    updTitle: "Updates",
    updHelp: "Recall checks once a day if a new version is out. On automatic it installs it, and tells you before it restarts.",
    updModes: { auto: "Automatic", notify: "Notify only", off: "Off" },
    updLatest: "You already have the latest version.",
    updOut: function (v) { return "Recall " + v + " is out."; },
    updNews: "What's new",
    updApply: "Update now",
    updThen: "When it is done, Recall restarts by itself.",
    applyTo: function (v) { return "Update to " + v; },
    ready: function (v, n) { return "Recall " + v + " is ready." + (n ? " Restarting in " + n + " seconds" : ""); },
    later: "Not now",
    restart: "Restart now",
    restartTo: function (v) { return "Restart to use " + v; },
    updDone: function (v) { return "Updated to " + v + ". Reopen your AI apps to use it."; },
    noRestart: "Recall did not come back on this page. If another Recall page opened, use that one; otherwise close Recall's window and open it again.",
    updDownloading: function (v) { return "Downloading " + v + "..."; },
    updVerifying: "Checking the file...",
    updRestarting: "Restarting...",
    updFailed: function (v) { return "Could not install the update, so Recall " + v + " stays."; },
    updBroken: "The downloaded file is damaged, so it was not installed.",
    updManual: "This copy of Recall updates the way you installed it.",
    updOffline: "Cannot reach GitHub. Check the connection and try again.",
    updLimited: "GitHub is getting too many requests from this network. Try again in an hour."
  },
  it: {
    sections: { memory: "Memoria", dash: "Dashboard", apps: "App collegate", dev: "Per sviluppatori" },
    version: function (v) { return "Versione " + v; },
    welcome: "Ti diamo il benvenuto in Recall",
    welcomeLead: "Recall dà alle tue app di IA una memoria che resta su questo computer, in una cartella di pagine di testo che puoi aprire quando vuoi.",
    where: "Cartella della memoria",
    whereDesc: "Dove Recall tiene le pagine. Una cartella vuota, o la cartella di una memoria che hai già.",
    lang: "Lingua di Recall",
    langDesc: "La lingua di questa dashboard e delle pagine nuove che Recall scrive.",
    connectThese: "App da collegare",
    connectDesc: "Recall si aggiunge alle impostazioni di queste app, così possono leggere e scrivere nella memoria. Puoi toglierla quando vuoi.",
    desktopWelcome: "Si apre Claude Desktop e ti chiede di confermare l'estensione.",
    noApps: "Non ho trovato app di IA su questo computer. Potrai collegarne una più tardi da qui.",
    start: "Inizia",
    working: "Un momento...",
    done: function (names, desktop, failed) {
      return (names.length ? "Fatto. Recall è collegata a " + joinNames(names, "e") + ": chiudile e riaprile per usarla." : "Fatto. La memoria è pronta: collega un'app di IA dalle Impostazioni.")
        + (desktop ? " In Claude Desktop conferma l'estensione." : "")
        + (failed.length ? " Non è stato possibile collegare " + joinNames(failed, "e") + ": riprova da Impostazioni, App collegate." : "");
    },
    memoryLead: "La tua memoria è una cartella di pagine di testo. Le tue app di IA la leggono e la arricchiscono; tu puoi aprirla, modificarla o spostarla quando vuoi.",
    folder: "Cartella della memoria",
    pages: function (n) { return n === 1 ? "1 pagina" : n + " pagine"; },
    noMemory: "Qui non c'è ancora una memoria: Recall la crea al prossimo avvio.",
    open: "Apri",
    change: "Cambia",
    newFolder: "Nuova cartella",
    newFolderDesc: "Incolla il percorso completo, per esempio C:\\\\Users\\\\tu\\\\Documenti\\\\Recall.",
    check: "Controlla",
    cancel: "Annulla",
    emptyThere: "Questa cartella è vuota.",
    moveHere: "Sposta qui la mia memoria",
    moveHereDesc: "Le pagine passano nella nuova cartella e lasciano quella vecchia.",
    startNew: "Inizia qui una memoria nuova",
    startNewDesc: "La memoria attuale resta dov'è, senza modifiche.",
    memoryThere: "In questa cartella c'è già una memoria: Recall userà quella.",
    useIt: "Usa questa memoria",
    otherThere: "Questa cartella contiene altri file. Scegli una cartella vuota, o la cartella di una memoria.",
    confirm: "Conferma",
    moved: function (n) { return "Memoria spostata (" + n + " file). Chiudi e riapri le tue app di IA."; },
    switched: "Cartella cambiata. Chiudi e riapri le tue app di IA per usarla.",
    langSaved: "Lingua salvata: la usano questa dashboard e le pagine nuove.",
    appsLead: "Le app collegate possono leggere e scrivere nella tua memoria. Dopo una modifica, chiudi e riapri l'app.",
    connected: "Collegata",
    notConnected: "Non collegata",
    notFound: "Non installata su questo computer",
    connectedNow: function (n) { return n + " collegata. Chiudila e riaprila per applicare la modifica."; },
    disconnectedNow: function (n) { return n + " scollegata. Chiudila e riaprila per applicare la modifica."; },
    desktop: "Claude Desktop",
    desktopDesc: "Recall scarica l'estensione e la apre, poi Claude Desktop ti chiede di installarla. Lascia vuoto il campo della cartella.",
    install: "Installa in Claude Desktop",
    download: "Scarica il file",
    desktopOpened: function (f) { return "Estensione aperta. Se Claude Desktop non chiede di installarla, trascina " + f + " nelle sue Impostazioni, Estensioni."; },
    code: "Claude Code",
    codeDesc: "Esegui questo comando una volta in un terminale.",
    copy: "Copia",
    copied: "Copiato",
    devLead: "Dettagli per gli strumenti che si collegano a Recall tramite un indirizzo, e per risolvere problemi.",
    address: "Indirizzo MCP",
    addressDesc: "Le app che si collegano a un URL possono usare questo indirizzo finché Recall è aperto.",
    settings: "File delle impostazioni",
    settingsDesc: "Dove Recall salva la cartella e la lingua. Ogni app lo legge da qui.",
    expired: "Questa pagina è scaduta. Riapri Recall per averne una nuova.",
    closed: "Recall è chiuso, quindi questa pagina non può cambiare niente. Riapri Recall, poi ricarica la pagina.",
    toSettings: "Impostazioni",
    toDash: "Torna alla dashboard",
    search: "Cerca una pagina",
    inMemory: "Nella tua memoria",
    num: { pages: "Pagine", decisions: "Decisioni", ideas: "Idee", todo: "Da fare" },
    hints: { decisions: "Le scelte che hai fatto e che le IA devono rispettare", ideas: "Proposte salvate ma non ancora decise" },
    noResults: "Nessuna pagina con questo nome",
    noEntries: { decisions: "Ancora nessuna decisione salvata.", ideas: "Nessuna idea aperta.", todo: "Niente da fare." },
    fewer: "Mostra meno",
    topics: "Argomenti",
    andMore: function (n) { return "e altri " + n; },
    appsUsing: "App che usano la memoria",
    notLinked: function (n) { return n + ", non collegata"; },
    graphLabel: "Grafo delle pagine della memoria. Le frecce seguono i collegamenti, Invio apre la pagina.",
    modes: { overview: "Panoramica", list: "Elenco" },
    nearby: "Solo pagine vicine",
    nearbyHelp: "Clicca un punto per vedere solo quella pagina e quelle collegate. Chiudila per rivederle tutte.",
    showing: { all: function (n) { return "Tutte le pagine, " + n; }, near: function (name) { return "Pagine vicine a " + name; }, sel: function (name, n) { return n ? name + " e " + (n === 1 ? "1 pagina collegata" : n + " pagine collegate") : name + ", nessun collegamento"; }, out: function (name) { return name + " non è nel grafo"; }, some: function (n, all) { return n + " pagine su " + all; } },
    loading: "Carico...",
    legendLabel: "Mostra o nascondi un tipo di pagina",
    types: { project: "progetto", concept: "concetto", person: "persona", place: "luogo", event: "evento", index: "indice", overview: "panoramica" },
    fit: "Ripristina vista",
    kinds: { memory: "Generale", wiki: "Argomenti", journal: "Diario", raw: "Fonti importate", other: "Altro" },
    graphHelp: "Ogni punto è una pagina, le linee sono i collegamenti. Clicca un punto per aprirlo.",
    kindOf: { memory: "Generale", wiki: "Argomento", journal: "Diario", raw: "Fonte", other: "Pagina" },
    announce: function (name, n) { return name + ", " + (n === 1 ? "1 collegamento" : n + " collegamenti"); },
    emptyTitle: "Le pagine compariranno qui quando un'IA salva qualcosa",
    emptyHow: "Chiedi a una delle tue app di IA di ricordare qualcosa su di te, poi torna qui.",
    recent: "Ultime modifiche",
    noRecent: "Ancora niente di salvato.",
    you: "Tu",
    fromDash: "Tu, dalla dashboard",
    did: { memory: function (n) { return n > 1 ? "ha salvato " + n + " voci in" : "ha salvato una voce in"; }, edit: function () { return "ha modificato"; }, other: function () { return "ha aggiornato"; } },
    today: "oggi", yesterday: "ieri",
    care: "Da sistemare",
    careKinds: { secret: "segreti da togliere", "broken-link": "collegamenti rotti", orphan: "pagine senza collegamenti", "old-idea": "idee ferme da più di 30 giorni", "to-ingest": "fonti da elaborare", stale: "pagine non aggiornate da 6 mesi" },
    otherProblems: "altri problemi di formato: chiedi a un'IA di fare la manutenzione",
    nothingToFix: "Niente da sistemare.",
    concerned: "Pagine coinvolte",
    back: "Indietro",
    close: "Chiudi",
    created: function (d) { return "creata " + d; },
    updated: function (d) { return "aggiornata " + d; },
    linksOut: "Collegata a",
    linksIn: "Collegata da",
    none: "nessuna",
    openFile: "Apri il file",
    issueText: { secret: "Questa pagina contiene qualcosa che sembra una password o una chiave. Aprila e cancellala.", "broken-link": function (t) { return "Un collegamento porta a " + t + ", una pagina che non esiste."; }, orphan: "Nessun'altra pagina la collega.", stale: "Non aggiornata da più di 6 mesi: controlla che sia ancora vera.", "old-idea": function (t) { return "Un'idea ferma da più di 30 giorni: " + t.replace(/^[^:]*: ([*][*][^*]+[*][*]: )?/, "").replace(/[.]$/, "") + ". Chiedi a un'IA di trasformarla in decisione o in cosa da fare, oppure di scartarla."; }, "to-ingest": "Una fonte non ancora elaborata. Chiedi a un'IA di elaborarla." },
    dismiss: { secret: "Non è un segreto", "broken-link": "Va bene così", orphan: "Va bene così", stale: "È ancora vera" },
    dismissed: "Fatto. La manutenzione non lo segnalerà più.",
    dismissNote: "Recall lo annota nella pagina, così nessuna IA lo segnala più.",
    undo: "Annulla",
    undone: "Annullato. La pagina è com'era.",
    graphStart: "Apri il grafo su",
    graphStartDesc: "Cosa mostra il grafo quando apri la dashboard.",
    startAll: "Panoramica", startLast: "Ultima pagina modificata",
    saved: "Salvato.",
    checkUpdates: "Cerca aggiornamenti",
    updTitle: "Aggiornamenti",
    updHelp: "Recall controlla una volta al giorno se è uscita una nuova versione. Con Automatici la installa, e ti avvisa prima di riavviarsi.",
    updModes: { auto: "Automatici", notify: "Solo avviso", off: "Spenti" },
    updLatest: "Hai già l'ultima versione.",
    updOut: function (v) { return "È uscito Recall " + v + "."; },
    updNews: "Novità",
    updApply: "Aggiorna ora",
    updThen: "Quando ha finito, Recall si riavvia da solo.",
    applyTo: function (v) { return "Aggiorna alla " + v; },
    ready: function (v, n) { return "Recall " + v + " è pronto." + (n ? " Riavvio tra " + n + " secondi" : ""); },
    later: "Non ora",
    restart: "Riavvia ora",
    restartTo: function (v) { return "Riavvia per usare la " + v; },
    updDone: function (v) { return "Aggiornato alla " + v + ". Riapri le tue app di IA per usarla."; },
    noRestart: "Recall non è tornato su questa pagina. Se se n'è aperta un'altra, usa quella; altrimenti chiudi la finestra di Recall e riaprilo.",
    updDownloading: function (v) { return "Scarico la " + v + "..."; },
    updVerifying: "Controllo il file...",
    updRestarting: "Riavvio...",
    updFailed: function (v) { return "Non sono riuscito a installare l'aggiornamento, quindi resta Recall " + v + "."; },
    updBroken: "Il file scaricato è danneggiato, quindi non l'ho installato.",
    updManual: "Questa copia di Recall si aggiorna come l'hai installata.",
    updOffline: "Non riesco a raggiungere GitHub. Controlla la connessione e riprova.",
    updLimited: "GitHub sta ricevendo troppe richieste da questa rete. Riprova fra un'ora."
  }
};

var fromHash = (location.hash.match(/t=([0-9a-f]+)/) || [])[1];
var token = fromHash || sessionStorage.getItem("recall-token") || "";
// Only a fresh token is taken out of the address: #settings must survive a reload
if (fromHash) { sessionStorage.setItem("recall-token", token); history.replaceState(null, "", location.pathname); }
var S = null;
var L = T.en;
var section = "memory";

// "a, b and c"
function joinNames(names, and) { return names.length < 2 ? names.join("") : names.slice(0, -1).join(", ") + " " + and + " " + names[names.length - 1]; }

function el(tag, props, kids) {
  var e = document.createElement(tag);
  if (props) Object.keys(props).forEach(function (k) {
    if (props[k] === undefined) return;
    if (k === "text") e.textContent = props[k];
    else if (k === "on") Object.keys(props.on).forEach(function (ev) { e.addEventListener(ev, props.on[ev]); });
    else if (k in e) e[k] = props[k];
    else e.setAttribute(k, props[k]);
  });
  (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
  return e;
}

var toastTimer = 0;
// action: { label, run } adds one button, Undo for example, and keeps the toast longer
function toast(text, bad, action) {
  var t = document.getElementById("toast");
  t.textContent = text;
  if (action) t.appendChild(el("button", { type: "button", text: action.label, on: { click: function () { t.className = ""; action.run(); } } }));
  t.className = "show" + (bad ? " bad" : "") + (action ? " act" : "");
  clearTimeout(toastTimer);
  // Long messages stay long enough to read
  toastTimer = setTimeout(function () { t.className = bad ? "bad" : ""; }, Math.max(action ? 12000 : bad ? 9000 : 6000, text.length * 60));
}

// A fixed bar while Recall cannot be reached, gone at the first answer; not during an update's restart
function down(on) {
  document.getElementById("downbar").textContent = L.closed;
  document.getElementById("downbar").className = on && !restartWait ? "" : "hidden";
}

function api(method, path, data) {
  return fetch(path, {
    method: method,
    headers: { "content-type": "application/json", "x-recall-token": token },
    body: data ? JSON.stringify(data) : undefined
  }).then(function (r) {
    down(false);
    return r.json().then(function (j) {
      if (r.status === 401) throw new Error(L.expired);
      if (!r.ok) {
        var e = new Error(j.error || r.statusText);
        e.code = j.code; // what went wrong in an update, for a message in this page's language
        throw e;
      }
      return j;
    });
  }, function () {
    var e = new Error(L.closed);
    e.closed = true;
    down(true);
    throw e;
  });
}

function busy(button, on) {
  button.disabled = on;
  if (button.classList.contains("switch")) return;
  if (on) { button.dataset.label = button.textContent; button.textContent = L.working; }
  else if (button.dataset.label) button.textContent = button.dataset.label;
}

function btn(text, onClick, primary) {
  return el("button", { type: "button", className: "btn" + (primary ? " primary" : ""), text: text, on: onClick ? { click: onClick } : undefined });
}

// One setting: name and explanation on the left, control on the right
function item(name, desc, ctl, extra) {
  var info = el("div", { className: "info" }, [el("div", { className: "name", text: name }), desc ? (typeof desc === "string" ? el("div", { className: "desc", text: desc }) : desc) : null]);
  return el("div", { className: "item" + (extra ? " " + extra : "") }, [info, ctl ? el("div", { className: "ctl" }, ctl) : null]);
}

function switcher(on, label, onToggle) {
  var s = el("button", { type: "button", className: "switch", role: "switch", "aria-checked": on ? "true" : "false", "aria-label": label });
  if (onToggle) s.addEventListener("click", function () { onToggle(s, s.getAttribute("aria-checked") !== "true"); });
  return s;
}

function langSelect(value, id) {
  return el("select", { id: id, "aria-label": L.lang }, S.langs.map(function (l) { return el("option", { value: l.id, text: l.name, selected: l.id === value }); }));
}

function copyButton(text) {
  var b = btn(L.copy);
  b.addEventListener("click", function () {
    navigator.clipboard.writeText(text).then(function () { b.textContent = L.copied; setTimeout(function () { b.textContent = L.copy; }, 2000); });
  });
  return b;
}

function welcome() {
  // Claude Desktop installs through its own extension, so its switch opens that instead
  var found = (S.claude || []).filter(function (a) { return a.cli || (a.id === "claude-desktop" && !a.connected); })
    .concat(S.apps).filter(function (a) { return a.installed; });
  var folder = el("input", { type: "text", value: S.kb, id: "folder", "aria-label": L.where, spellcheck: false });
  var lang = langSelect(S.lang, "lang");
  var switches = found.map(function (a) {
    var s = switcher(true, a.name, function (s, on) { s.setAttribute("aria-checked", on ? "true" : "false"); });
    s.dataset.id = a.id;
    return item(a.name, a.id === "claude-desktop" ? L.desktopWelcome : null, [s]);
  });
  var go = btn(L.start, null, true);
  go.addEventListener("click", function () {
    busy(go, true);
    api("POST", "/api/memory", { kb: folder.value, lang: lang.value, mode: "new" })
      .then(function () {
        var picked = found.filter(function (a, i) { return switches[i].querySelector(".switch").getAttribute("aria-checked") === "true"; });
        var names = [], failed = [], desktop = false;
        // One at a time, and one failure does not stop the others
        return picked.reduce(function (p, a) {
          return p.then(function () {
            if (a.id === "claude-desktop") return api("POST", "/api/claude-desktop").then(function () { desktop = true; }, function () { failed.push(a.name); });
            return api("POST", "/api/apps", { id: a.id, connect: true }).then(function (r) {
              ((r[a.id] || "").indexOf("error") === 0 ? failed : names).push(a.name);
            }, function () { failed.push(a.name); });
          });
        }, Promise.resolve()).then(function () { toast(L.done(names, desktop, failed), failed.length > 0); });
      })
      .then(function () { return load(); })
      .catch(function (e) { busy(go, false); toast(e.message, true); });
  });
  var where = el("div", { className: "item stack" }, [
    el("div", { className: "info" }, [el("div", { className: "name", text: L.where }), el("div", { className: "desc", text: L.whereDesc })]),
    folder
  ]);
  return [
    el("h1", { text: L.welcome }),
    el("p", { className: "lead", text: L.welcomeLead }),
    where,
    item(L.lang, L.langDesc, [lang]),
    el("h2", { text: L.connectThese }),
    found.length ? el("p", { className: "desc", style: "margin:8px 0 0", text: L.connectDesc }) : null,
    found.length ? el("div", null, switches) : el("p", { className: "desc", text: L.noApps }),
    el("div", { className: "welcome-go" }, [go])
  ];
}

function memoryPage() {
  var hasMemory = S.memory.folder === "memory";
  var info = el("div", null, [
    el("div", { className: "path", text: S.kb }),
    el("div", { className: "desc", text: hasMemory ? L.pages(S.memory.pages) : L.noMemory })
  ]);
  var panel = el("div", { className: "hidden" });
  var changeBtn = btn(L.change);
  changeBtn.addEventListener("click", function () {
    panel.textContent = "";
    panel.appendChild(changer(function () { panel.className = "hidden"; changeBtn.disabled = false; changeBtn.focus(); }));
    panel.className = "sub";
    changeBtn.disabled = true;
    var input = panel.querySelector("input");
    if (input) input.focus();
  });
  var openBtn = btn(L.open, function () { api("POST", "/api/open").catch(function (e) { toast(e.message, true); }); });
  if (!hasMemory) openBtn.disabled = true;
  var lang = langSelect(S.lang, "lang");
  lang.addEventListener("change", function () {
    api("POST", "/api/memory", { kb: S.kb, lang: lang.value })
      .then(function () { return load(); })
      .then(function () { toast(L.langSaved); })
      .catch(function (e) { toast(e.message, true); });
  });
  return [
    el("h1", { text: L.sections.memory }),
    el("p", { className: "lead", text: L.memoryLead }),
    item(L.folder, info, [openBtn, changeBtn]),
    panel,
    item(L.lang, L.langDesc, [lang])
  ];
}

function changer(close) {
  var wrap = el("div");
  var input = el("input", { type: "text", id: "newfolder", value: "", "aria-label": L.newFolder, spellcheck: false });
  var result = el("div");
  function apply(mode, button) {
    busy(button, true);
    api("POST", "/api/memory", { kb: input.value, lang: S.lang, mode: mode })
      .then(function (r) { toast(mode === "move" ? L.moved(r.moved) : L.switched); return load(); })
      .catch(function (e) { busy(button, false); toast(e.message, true); });
  }
  function check() {
    result.textContent = "";
    api("GET", "/api/folder?path=" + encodeURIComponent(input.value)).then(function (r) {
      if (r.folder === "other") { result.appendChild(el("p", { className: "note bad", text: L.otherThere })); return; }
      if (r.folder === "memory") {
        result.appendChild(el("p", { className: "note", text: L.memoryThere }));
        result.appendChild(el("div", { className: "welcome-go" }, [btn(L.useIt, function (e) { apply("new", e.currentTarget); }, true)]));
        return;
      }
      var hasMemory = S.memory.folder === "memory";
      var move = el("input", { type: "radio", name: "mode", value: "move", checked: hasMemory, disabled: !hasMemory });
      var fresh = el("input", { type: "radio", name: "mode", value: "new", checked: !hasMemory });
      result.appendChild(el("p", { className: "desc", text: L.emptyThere }));
      result.appendChild(el("label", { className: "radio" }, [move, el("span", null, [L.moveHere, el("small", { text: L.moveHereDesc })])]));
      result.appendChild(el("label", { className: "radio" }, [fresh, el("span", null, [L.startNew, el("small", { text: L.startNewDesc })])]));
      result.appendChild(el("div", { className: "welcome-go" }, [btn(L.confirm, function (e) { apply(move.checked ? "move" : "new", e.currentTarget); }, true)]));
    }).catch(function (e) { toast(e.message, true); });
  }
  input.addEventListener("keydown", function (e) { if (e.key === "Enter") check(); if (e.key === "Escape") { wrap.remove(); close(); } });
  wrap.appendChild(el("div", { className: "item stack" }, [
    el("div", { className: "info" }, [el("div", { className: "name", text: L.newFolder }), el("div", { className: "desc", text: L.newFolderDesc })]),
    input,
    el("div", { className: "row-actions" }, [btn(L.check, check), btn(L.cancel, function () { wrap.remove(); close(); })])
  ]));
  wrap.appendChild(result);
  return wrap;
}

function appRow(a) {
  if (!a.installed) return item(a.name, L.notFound, null, "off");
  var desc = el("div", { className: "desc", text: a.connected ? L.connected : L.notConnected });
  var s = switcher(a.connected, a.name, function (s, on) {
    busy(s, true);
    api("POST", "/api/apps", { id: a.id, connect: on })
      .then(function (r) {
        var out = r[a.id] || "";
        if (out.indexOf("error") === 0) throw new Error(out.slice(7));
        toast(on ? L.connectedNow(a.name) : L.disconnectedNow(a.name));
        return load();
      })
      .catch(function (e) { busy(s, false); toast(e.message, true); });
  });
  return item(a.name, desc, [s]);
}

function appsPage() {
  var desktop = (S.claude || []).filter(function (a) { return a.id === "claude-desktop" && a.installed; })[0];
  var code = (S.claude || []).filter(function (a) { return a.id === "claude-code"; })[0];
  // Once connected the how-to is noise: what stays is the button, for a reinstall
  function state(a, text) { return !a || !a.installed ? text : a.connected ? L.connected : L.notConnected + ". " + text; }
  var dl = el("a", { className: "btn", href: "https://github.com/jreloaded/recall/releases/latest/download/recall.mcpb", text: L.download, target: "_blank", rel: "noopener" });
  var install = btn(L.install, function () {
    busy(install, true);
    api("POST", "/api/claude-desktop", {})
      .then(function (r) { busy(install, false); toast(L.desktopOpened(r.file)); })
      .catch(function (e) { busy(install, false); toast(e.message, true); });
  }, !(desktop && desktop.connected));
  return [
    el("h1", { text: L.sections.apps }),
    el("p", { className: "lead", text: L.appsLead }),
    // With its command on this computer Claude Code gets a switch like the other apps
    code && code.cli ? appRow(code) : el("div", { className: "item stack" }, [
      el("div", { className: "info" }, [el("div", { className: "name", text: L.code }), el("div", { className: "desc", text: state(code, L.codeDesc) })]),
      el("code", { text: S.claudeCode }),
      el("div", { className: "row-actions" }, [copyButton(S.claudeCode)])
    ]),
    item(L.desktop, state(desktop, L.desktopDesc), [install, dl])
  ].concat(S.apps.map(appRow));
}

function devPage() {
  return [
    el("h1", { text: L.sections.dev }),
    el("p", { className: "lead", text: L.devLead }),
    el("div", { className: "item stack" }, [
      el("div", { className: "info" }, [el("div", { className: "name", text: L.address }), el("div", { className: "desc", text: L.addressDesc })]),
      el("code", { text: S.mcpUrl }),
      el("div", { className: "row-actions" }, [copyButton(S.mcpUrl)])
    ]),
    el("div", { className: "item stack" }, [
      el("div", { className: "info" }, [el("div", { className: "name", text: L.settings }), el("div", { className: "desc", text: L.settingsDesc })]),
      el("code", { text: S.settingsFile })
    ])
  ];
}

function dashSettings() {
  var sel = el("select", { "aria-label": L.graphStart }, [
    el("option", { value: "all", text: L.startAll, selected: S.graphStart !== "last" }),
    el("option", { value: "last", text: L.startLast, selected: S.graphStart === "last" })
  ]);
  sel.addEventListener("change", function () {
    api("POST", "/api/settings", { graphStart: sel.value })
      .then(function () { S.graphStart = sel.value; toast(L.saved); })
      .catch(function (e) { toast(e.message, true); });
  });
  return [el("h1", { text: L.sections.dash }), item(L.graphStart, L.graphStartDesc, [sel])].concat(updSettings());
}

// ---------- updates ----------
// The check and the download run in Recall, never in this page: it only asks Recall how it is going

var U = null;          // what /api/update returned; null where this Recall has no updater
var pollTimer = 0;
var countTimer = 0;
var countdown = 0;
var restartWait = 0;
var polling = false;
var lastU = "";
var note = null;       // the answer to a check, { text, bad }, for a few seconds
var noteTimer = 0;
var offered = false;   // the person asked and a version is out: nothing downloads until they say so

// One request at a time; fast only while something is happening
function pollUpdate() {
  clearTimeout(pollTimer);
  if (polling || restartWait) return;
  polling = true;
  api("GET", "/api/update").then(showUpdate).catch(function () {}).then(function () {
    polling = false;
    if (restartWait) return;
    var busyNow = U && U.step !== "idle" && !(U.step === "ready" && U.postponed);
    pollTimer = setTimeout(pollUpdate, busyNow ? 1000 : 30000);
  });
}

function showUpdate(u) {
  // A tab that slept through the restart finds a new Recall behind it
  if (S && u.current !== S.version) return location.reload();
  var first = !U;
  U = u;
  // localStorage, not sessionStorage: shown in one tab only, not again in every new one
  if (first && u.updatedFrom && !localStorage.getItem("recall-updated-" + u.current)) {
    localStorage.setItem("recall-updated-" + u.current, "1");
    tell(L.updDone(u.current));
  }
  // Rebuilding unchanged buttons every second would eat clicks and keyboard focus
  var key = JSON.stringify(u);
  if (key === lastU) return;
  lastU = key;
  renderUpdTop();
  renderUpdSettings();
  renderUpdBar();
  if (u.step === "restarting") waitRestart();
}

// A newer version that this copy can install and has not installed yet
function installable() { return U && U.latest && U.canInstall && U.step === "idle"; }

function renderUpdTop() {
  if (!S) return;
  var b = document.getElementById("update");
  var n = document.getElementById("news");
  document.getElementById("ver").textContent = "v" + S.version;
  b.classList.toggle("hidden", !U);
  // After "Not now" the bar goes away and this button keeps the restart at hand
  b.textContent = stepText() || (U && U.step === "ready" ? L.restartTo(U.latest) : installable() ? L.applyTo(U.latest) : L.checkUpdates);
  b.disabled = !!U && U.step !== "idle" && U.step !== "ready";
  n.textContent = L.updNews;
  n.classList.toggle("hidden", !(U && U.latest && U.page));
  if (U && U.page) n.href = U.page;
}

// What Recall is doing right now, shown by the button and the settings
function stepText() {
  return !U ? "" : U.step === "downloading" ? L.updDownloading(U.latest) : U.step === "verifying" ? L.updVerifying : U.step === "restarting" ? L.updRestarting : "";
}

function checkNow(button) {
  if (U && U.step === "ready") return restartNow();
  if (installable()) return applyNow();
  busy(button, true);
  api("POST", "/api/update/check").then(function (u) {
    busy(button, false);
    offered = !!u.latest && u.canInstall;
    showUpdate(u);
    if (!u.latest) tell(L.updLatest);
    else if (!u.canInstall) tell(L.updOut(u.latest) + " " + L.updManual);
    else renderUpdBar();
  }).catch(function (e) { busy(button, false); tell(e.code === "limited" ? L.updLimited : L.updOffline, true); });
}

// Pressed by the person, so one yes is enough: download, check, restart
function applyNow() {
  offered = true;
  api("POST", "/api/update/apply", { wait: false }).then(showUpdate, function (e) {
    // The connection drops when Recall restarts: that is the good case
    if (e.closed) return waitRestart();
    offered = false;
    tell(e.code === "broken" ? L.updBroken : L.updFailed(S.version), true);
    pollUpdate();
  });
  // Show the steps while the download runs
  setTimeout(pollUpdate, 300);
}

function restartNow() {
  clearInterval(countTimer);
  countTimer = 0;
  api("POST", "/api/update/restart").then(showUpdate, function (e) {
    if (e.closed) return waitRestart();
    toast(e.message, true);
  });
}

// An answer about updates, next to the button that asked
function tell(text, bad) {
  note = { text: text, bad: bad };
  clearTimeout(noteTimer);
  noteTimer = setTimeout(function () { note = null; renderUpdBar(); }, Math.max(bad ? 9000 : 5000, text.length * 60));
  renderUpdBar();
}

// Everything updates have to say shows here, under the button. One thing at a time
function renderUpdBar() {
  if (restartWait) return placeBar();
  var step = U && U.step, inSettings = location.hash === "#settings";
  var counting = step === "ready" && !U.postponed;
  if (counting && countTimer) return placeBar();
  clearInterval(countTimer);
  countTimer = 0;
  if (counting) return countBar();
  if (note) return fillBar(note.text, [], note.bad);
  // The settings page says the rest in its own line
  if (offered && !inSettings && installable()) return fillBar(L.updOut(U.latest), [
    btn(L.updApply, applyNow, true),
    btn(L.later, function () { offered = false; renderUpdBar(); document.getElementById("update").focus(); })
  ]);
  if (offered && !inSettings && (step === "downloading" || step === "verifying")) return fillBar(L.updThen, []);
  document.getElementById("updbar").className = "hidden";
}

function fillBar(text, buttons, bad) {
  var bar = document.getElementById("updbar"), span = el("span", { text: text });
  bar.className = bad ? "bad" : "";
  bar.textContent = "";
  bar.appendChild(span);
  buttons.forEach(function (b) { bar.appendChild(b); });
  placeBar();
  return span;
}

// Under the button the person pressed, inside the window; at the top when that button is not on screen
function placeBar() {
  var bar = document.getElementById("updbar");
  var b = location.hash === "#settings" ? document.querySelector("#upd-settings button") : document.getElementById("update");
  var r = b && b.getBoundingClientRect(), on = r && r.width > 0;
  bar.style.top = (on ? r.bottom + 8 : 8) + "px";
  bar.style.left = Math.max(8, Math.min(on ? r.left : (innerWidth - bar.offsetWidth) / 2, innerWidth - bar.offsetWidth - 8)) + "px";
}
addEventListener("resize", placeBar);

// Only for updates Recall installed by itself. Built once: each second only the text changes, so the
// buttons keep their clicks, and a screen reader hears it once
function countBar() {
  countdown = 10;
  var text = fillBar(L.ready(U.latest, countdown), [
    btn(L.restart, restartNow, true),
    btn(L.later, function () {
      clearInterval(countTimer);
      countTimer = 0;
      api("POST", "/api/update/later").then(showUpdate).catch(function (e) { toast(e.message, true); });
    })
  ]);
  text.setAttribute("aria-live", "off");
  countTimer = setInterval(function () {
    countdown--;
    if (countdown <= 0) restartNow(); else text.textContent = L.ready(U.latest, countdown);
  }, 1000);
}

// Recall comes back on the same address: reload once it answers with the new version
function waitRestart() {
  if (restartWait) return;
  clearTimeout(pollTimer);
  clearInterval(countTimer);
  var bar = document.getElementById("updbar");
  fillBar(L.updRestarting, []);
  var since = Date.now();
  restartWait = setInterval(function () {
    if (Date.now() - since > 30000) {
      clearInterval(restartWait);
      bar.className = "bad";
      bar.textContent = L.noRestart;
      placeBar();
      return;
    }
    api("GET", "/api/state").then(function (s) {
      if (s.version !== S.version) { clearInterval(restartWait); location.reload(); }
    }).catch(function () {});
  }, 1000);
}

function updSettings() {
  var sel = el("select", { "aria-label": L.updTitle }, ["auto", "notify", "off"].map(function (m) {
    return el("option", { value: m, text: L.updModes[m], selected: (S.updates || "auto") === m });
  }));
  sel.addEventListener("change", function () {
    api("POST", "/api/settings", { updates: sel.value })
      .then(function () { S.updates = sel.value; toast(L.saved); })
      .catch(function (e) { toast(e.message, true); });
  });
  var box = el("div", { id: "upd-settings" });
  renderUpdSettings(box);
  return [item(L.updTitle, L.updHelp, [sel]), box];
}

function renderUpdSettings(box) {
  box = box || document.getElementById("upd-settings");
  if (!box) return;
  box.textContent = "";
  if (!U) return;
  var desc = el("div", { className: "desc" });
  var say = function (t) { desc.appendChild(document.createTextNode(t)); };
  if (stepText()) say(stepText());
  else if (U.step === "ready") say(L.ready(U.latest, 0));
  else if (U.latest) {
    say(L.updOut(U.latest) + " ");
    if (U.page) desc.appendChild(el("a", { className: "linkish", href: U.page, target: "_blank", rel: "noopener", text: L.updNews }));
    if (!U.canInstall) say(" " + L.updManual);
  } else say(L.updLatest);
  if (U.error && U.step === "idle") say(" " + (U.error.code === "broken" ? L.updBroken : L.updFailed(U.current)));
  var b = U.step === "ready" ? btn(L.restart, restartNow, true) : installable() ? btn(L.updApply, applyNow, true) : btn(L.checkUpdates, function () { checkNow(b); });
  b.disabled = U.step !== "idle" && U.step !== "ready";
  box.appendChild(item(L.version(U.current), desc, [b]));
}


var PAGES = { memory: memoryPage, dash: dashSettings, apps: appsPage, dev: devPage };

// Settings and welcome share the window laid out like a settings page
function renderShell() {
  var nav = document.getElementById("nav");
  var app = document.getElementById("app");
  var back = document.getElementById("back");
  document.getElementById("version").textContent = L.version(S.version);
  nav.textContent = "";
  app.textContent = "";
  if (!S.configured) {
    nav.className = "hidden";
    back.className = "back hidden";
    welcome().forEach(function (n) { if (n) app.appendChild(n); });
    return;
  }
  nav.className = "";
  back.className = "back";
  back.textContent = L.toDash;
  back.onclick = function () { location.hash = ""; };
  Object.keys(PAGES).forEach(function (id) {
    var b = el("button", { type: "button", text: L.sections[id] });
    if (id === section) b.setAttribute("aria-current", "page");
    b.addEventListener("click", function () { section = id; renderShell(); app.querySelector("h1").focus(); });
    nav.appendChild(b);
  });
  PAGES[section]().forEach(function (n) { if (n) app.appendChild(n); });
  var h = app.querySelector("h1");
  if (h) h.tabIndex = -1;
}

// One address per view: #settings, or the dashboard. The welcome shows until a memory is set up
function render() {
  L = T[S.lang] || T.en;
  document.documentElement.lang = S.lang;
  var dash = S.configured && location.hash !== "#settings";
  document.getElementById("dash").className = dash ? "" : "hidden";
  document.getElementById("shell").className = dash ? "shell hidden" : "shell";
  if (!dash) shownMode = null;
  if (dash) renderDash(); else renderShell();
  renderUpdBar();
}

// ---------- dashboard ----------

var O = null;          // what /api/overview returned
var G = null;          // the force-graph instance
var mode = "overview"; // overview or list
var near = false;      // with a page open, the graph shows only that page and its links
var sel = null;        // id of the page in the panel
var cursor = null;     // id the keyboard is on
var hover = null;
var started = false;   // the graph start option applies once per page load
var rightView = "activity";
var opener = null;     // what had focus before the panel opened
var nodes = {};        // id to the node object force-graph moves around
var known = {};        // titles of pages the graph leaves out (index, log), learnt from the panel
var listBack = null;    // the list a page was opened from, for Back when the trail is empty
var allTopics = false; // the topics list is open past the first five
var trail = [];        // pages opened before this one in the panel, for Back
var hidden = { journal: true }; // kinds the legend hides; the journal starts hidden, one lone point per day
var shownMode = null;  // the mode the graph last drew, to refit when it changes

// Colors are read once per frame: the graph asks for them for every point
var colors = {};
function css(v) { return colors[v] || (colors[v] = getComputedStyle(document.documentElement).getPropertyValue(v).trim()); }
// Pages read by their title; the file name stays in the panel and in search
function nameOf(id) { return nodes[id] ? nodes[id].title || nodes[id].name : known[id] || id.split("/").pop().replace(/[.]md$/, ""); }
function matches(n, q) { return !q || n.title.toLowerCase().indexOf(q) >= 0 || n.name.toLowerCase().indexOf(q) >= 0; }
function localDay(offset) {
  var d = new Date(Date.now() - offset * 86400000);
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}
function when(d) {
  if (d === localDay(0)) return L.today;
  if (d === localDay(1)) return L.yesterday;
  return new Date(d + "T12:00:00").toLocaleDateString(S.lang, { day: "numeric", month: "short" });
}
var AGENTS = { "claude-code": "Claude Code", "claude-desktop": "Claude Desktop", codex: "Codex", cursor: "Cursor", gemini: "Gemini", chatgpt: "ChatGPT", copilot: "Copilot" };
function who(agent) { return agent === "dashboard" ? L.fromDash : agent === "human" ? L.you : AGENTS[agent] || agent; }
function pageButton(id) { return el("button", { type: "button", className: "linkish", text: nameOf(id), on: { click: function () { select(id); } } }); }

function loadOverview() {
  return api("GET", "/api/overview").then(function (o) {
    O = o;
    // Names for the activity and the panel, before the graph has placed anything
    O.nodes.forEach(function (n) { if (!nodes[n.id]) nodes[n.id] = { id: n.id, name: n.name, title: n.title }; });
    // Pages deleted since the last load stop being clickable
    var live = {};
    O.nodes.forEach(function (n) { live[n.id] = true; });
    Object.keys(nodes).forEach(function (id) { if (!live[id]) delete nodes[id]; });
  });
}

function renderDash() {
  document.getElementById("to-settings").textContent = L.toSettings;
  renderUpdTop();
  document.getElementById("search").placeholder = L.search;
  document.getElementById("search").setAttribute("aria-label", L.search);
  document.getElementById("graph").setAttribute("aria-label", L.graphLabel);
  if (!O) { loadOverview().then(renderDash).catch(function (e) { toast(e.message, true); }); return; }
  if (!started) {
    started = true;
    if (S.graphStart === "last" && O.last) { near = true; sel = cursor = O.last; rightView = "panel"; }
  }
  renderLeft();
  renderRight();
  renderModes();
  renderGraph();
}

function renderLeft() {
  var c = document.getElementById("left");
  c.textContent = "";
  c.appendChild(el("h2", { text: L.inMemory }));
  // Pages opens the list; the others show their entries in the right column
  [["pages", O.counts.pages], ["decisions", O.counts.decisions], ["ideas", O.counts.ideas], ["todo", O.counts.todos]].forEach(function (r) {
    var open = r[0] === "pages"
      ? function () { if (mode !== "list") { mode = "list"; renderModes(); renderGraph(); } }
      : function () { showEntries(r[0], true); };
    var label = el("span", { className: "lbl" }, [el("span", { text: L.num[r[0]] }), L.hints[r[0]] && el("small", { text: L.hints[r[0]] })]);
    c.appendChild(el("button", { type: "button", className: "num", "data-key": r[0], "aria-current": rightView === "list:" + r[0] ? "true" : "false", on: { click: open } }, [label, el("strong", { text: String(r[1]) })]));
  });
  if (O.topics.length) {
    c.appendChild(el("h2", { text: L.topics }));
    (allTopics ? O.topics : O.topics.slice(0, 5)).forEach(function (t) {
      var kids = [el("span", { text: t.title }), el("span", { text: String(t.pages) })];
      c.appendChild(t.page && nodes[t.page]
        ? el("button", { type: "button", className: "row", on: { click: function () { select(t.page); } } }, kids)
        : el("div", { className: "row" }, kids));
    });
    if (O.topics.length > 5) c.appendChild(el("button", { type: "button", className: "linkish more", text: allTopics ? L.fewer : L.andMore(O.topics.length - 5), on: { click: function () {
      allTopics = !allTopics;
      renderLeft();
      document.querySelector("#left button.more").focus();
    } } }));
  }
  // Claude first: shown only, its settings stay its own
  var apps = (S.claude || []).concat(S.apps).filter(function (a) { return a.installed; });
  if (apps.length) {
    c.appendChild(el("h2", { text: L.appsUsing }));
    apps.forEach(function (a) {
      c.appendChild(el("div", { className: "app" + (a.connected ? "" : " off") }, [el("span", { className: "dot" + (a.connected ? "" : " off") }), el("span", { text: a.connected ? a.name : L.notLinked(a.name) })]));
    });
  }
}

// Which list the right column shows, marked in the left one
function markLeft() {
  [].forEach.call(document.querySelectorAll("#left button.num"), function (b) { b.setAttribute("aria-current", rightView === "list:" + b.getAttribute("data-key") ? "true" : "false"); });
}

var MAIN = ["secret", "broken-link", "orphan", "old-idea", "to-ingest", "stale"];

function renderRight() {
  if (rightView === "panel" && sel && nodes[sel]) return showPanel(sel, false);
  if (rightView.indexOf("care:") === 0) return showConcerned(rightView.slice(5), false);
  if (rightView.indexOf("list:") === 0) return showEntries(rightView.slice(5), false);
  rightView = "activity";
  markLeft();
  var c = document.getElementById("right");
  c.textContent = "";
  // What needs fixing comes first; with nothing to fix, the quiet line goes below the changes
  var care = [];
  MAIN.forEach(function (k) {
    var n = O.problems.filter(function (p) { return p.kind === k; }).length;
    if (n) care.push(el("button", { type: "button", className: "care" + (k === "secret" ? " bad" : ""), on: { click: function () { showConcerned(k, true); } } }, [el("strong", { text: String(n) }), el("span", { text: L.careKinds[k] })]));
  });
  var other = O.problems.filter(function (p) { return MAIN.indexOf(p.kind) < 0; }).length;
  if (other) care.push(el("div", { className: "care quiet" }, [el("strong", { text: String(other) }), el("span", { text: L.otherProblems })]));
  if (care.length) {
    c.appendChild(el("h2", { text: L.care }));
    care.forEach(function (x) { c.appendChild(x); });
  }
  c.appendChild(el("h2", { text: L.recent }));
  // Several saves in a row on the same page read as one line
  var groups = [];
  O.recent.forEach(function (x) {
    var g = groups[groups.length - 1];
    if (g && g.agent === x.agent && g.page === x.page && g.date === x.date && g.action === x.action) g.n++;
    else groups.push({ agent: x.agent, page: x.page, date: x.date, action: x.action, n: 1 });
  });
  if (!groups.length) c.appendChild(el("p", { className: "more", text: L.noRecent }));
  groups.slice(0, 8).forEach(function (g) {
    var did = (L.did[g.action] || L.did.other)(g.n);
    c.appendChild(el("div", { className: "change" }, [
      el("span", { className: "who", text: who(g.agent) + " " }),
      el("span", { className: "what", text: did + " " }),
      g.page && nodes[g.page] ? pageButton(g.page) : null,
      el("span", { className: "what", text: (g.page && nodes[g.page] ? ", " : "") + when(g.date) })
    ]));
  });
  if (!care.length) {
    c.appendChild(el("h2", { text: L.care }));
    c.appendChild(el("p", { className: "more", text: L.nothingToFix }));
  }
}

// The pages a kind of problem concerns; the graph moves to the first one
function showConcerned(kind, move) {
  rightView = "care:" + kind;
  markLeft();
  var paths = [];
  O.problems.forEach(function (p) { if (p.kind === kind && p.path && paths.indexOf(p.path) < 0) paths.push(p.path); });
  var c = document.getElementById("right");
  c.textContent = "";
  var back = btn(L.back, function () { rightView = "activity"; renderRight(); });
  c.appendChild(el("div", { className: "panel-head" }, [el("h3", { text: L.careKinds[kind], tabIndex: -1 }), back]));
  c.appendChild(el("h2", { text: L.concerned }));
  paths.forEach(function (p) { c.appendChild(el("div", { className: "row" }, [nodes[p] ? pageButton(p) : el("span", { text: p })])); });
  if (move) {
    c.querySelector("h3").focus();
    var first = paths.filter(function (p) { return nodes[p]; })[0];
    if (first) { cursor = first; focusGraph(first); }
  }
}

// Decisions, ideas or things to do, by page; a page title opens the page, and its Back comes here
function showEntries(key, move) {
  if (sel) select(null);
  var view = "list:" + key;
  rightView = view;
  markLeft();
  var c = document.getElementById("right");
  // A refresh redraws the list: focus inside it stays on its title
  if (c.contains(document.activeElement)) move = true;
  c.textContent = "";
  c.setAttribute("aria-busy", "true");
  var title = el("h3", { text: L.num[key], tabIndex: -1 });
  c.appendChild(el("div", { className: "panel-head" }, [title, btn(L.close, function () { rightView = "activity"; renderRight(); })]));
  if (L.hints[key]) c.appendChild(el("div", { className: "meta", text: L.hints[key] }));
  var wait = c.appendChild(el("p", { className: "more", text: L.loading }));
  if (move) title.focus();
  api("GET", "/api/entries?kind=" + { decisions: "decision", ideas: "idea", todo: "todo" }[key]).then(function (groups) {
    if (rightView !== view) return;
    c.removeAttribute("aria-busy");
    wait.remove();
    if (!groups.length) c.appendChild(el("p", { className: "more", text: L.noEntries[key] }));
    groups.forEach(function (g) {
      known[g.path] = g.title;
      var name = nodes[g.path]
        ? el("button", { type: "button", className: "linkish", text: g.title, on: { click: function () { select(g.path, false, view); } } })
        : g.title;
      c.appendChild(el("h2", {}, [name]));
      c.appendChild(el("ul", { className: "entries" }, g.items.map(function (it) {
        return el("li", {}, [it.date && el("span", { className: "when", text: when(it.date) }), it.text]);
      })));
    });
  }).catch(function (e) { c.removeAttribute("aria-busy"); toast(e.message, true); });
}

function showPanel(id, focus) {
  rightView = "panel";
  markLeft();
  var c = document.getElementById("right");
  function head(text) {
    var title = el("h3", { text: text, tabIndex: -1 });
    c.appendChild(el("div", { className: "panel-head" }, [title, btn(L.close, function () { select(null); })]));
    return title;
  }
  // The head shows at once, so the click answers before the page arrives
  c.textContent = "";
  c.setAttribute("aria-busy", "true");
  var first = head(nameOf(id));
  c.appendChild(el("p", { className: "more", text: L.loading }));
  if (focus) first.focus();
  api("GET", "/api/page?path=" + encodeURIComponent(id)).then(function (p) {
    if (sel !== id) return;
    var had = document.activeElement === first;
    known[id] = p.title;
    Object.keys(p.names || {}).forEach(function (k) { known[k] = p.names[k]; });
    c.textContent = "";
    c.removeAttribute("aria-busy");
    var title = head(p.title);
    var type = p.type && L.types[p.type] ? " (" + L.types[p.type] + ")" : "";
    c.appendChild(el("div", { className: "meta", text: [L.kindOf[p.kind] + type, p.created && L.created(when(p.created)), p.updated && L.updated(when(p.updated))].filter(Boolean).join(", ") }));
    O.problems.filter(function (x) { return x.path === id && L.issueText[x.kind]; }).forEach(function (x) {
      var text = typeof L.issueText[x.kind] === "function" ? L.issueText[x.kind](x.detail) : L.issueText[x.kind];
      var box = el("div", { className: "issue" + (x.kind === "secret" ? " bad" : "") }, [el("div", { text: text })]);
      if (x.ok) {
        box.appendChild(el("div", { className: "meta", text: L.dismissNote }));
        box.appendChild(btn(L.dismiss[x.kind], function (e) {
          busy(e.currentTarget, true);
          api("POST", "/api/dismiss", { path: id, ok: x.ok })
            .then(function () {
              toast(L.dismissed, false, { label: L.undo, run: function () {
                api("POST", "/api/undismiss", { path: id })
                  .then(function () { toast(L.undone); return loadOverview(); })
                  .then(renderDash)
                  .catch(function (err) { toast(err.message, true); });
              } });
              return loadOverview();
            })
            .then(renderDash)
            .catch(function (err) { toast(err.message, true); });
        }));
      }
      c.appendChild(box);
    });
    var acts = [];
    if (trail.length) acts.push(btn(L.back, function () { select(trail.pop(), true); }));
    else if (listBack) acts.push(btn(L.back, function () { var v = listBack; select(null); showEntries(v.slice(5), true); }));
    acts.push(btn(L.openFile, function () { api("POST", "/api/open-page", { path: id }).catch(function (e) { toast(e.message, true); }); }, true));
    c.appendChild(el("div", { className: "acts" }, acts));
    c.appendChild(el("div", { className: "file", text: p.path }));
    [[L.linksOut, p.out], [L.linksIn, p.in]].forEach(function (r) {
      c.appendChild(el("h2", { text: r[0] }));
      c.appendChild(r[1].length ? el("div", { className: "links" }, r[1].map(pageButton)) : el("div", { className: "more", text: L.none }));
    });
    if (p.excerpt) c.appendChild(el("div", { className: "excerpt", text: p.excerpt }));
    if (had) title.focus();
    caption();
  }).catch(function (e) { c.removeAttribute("aria-busy"); toast(e.message, true); });
}

// fromBack: the Back button, which must not add the page it leaves to the trail again.
// from: the list the page was opened from, so Back can return to it
function select(id, fromBack, from) {
  if (id && !sel) { opener = document.activeElement; listBack = from || null; }
  if (id && sel && sel !== id && !fromBack) trail.push(sel);
  if (!id) { trail = []; listBack = null; }
  sel = id;
  if (id) { cursor = id; showPanel(id, true); if (near) renderGraph(); else { caption(); redraw(); fit(id); } }
  else {
    rightView = "activity";
    renderRight();
    if (near) renderGraph(); else { caption(); redraw(); fit(null); }
    if (opener && document.contains(opener)) opener.focus();
    opener = null;
  }
  announce();
}

function renderModes() {
  var m = document.getElementById("modes");
  m.textContent = "";
  ["overview", "list"].forEach(function (k) {
    m.appendChild(el("button", { type: "button", text: L.modes[k], "aria-pressed": mode === k ? "true" : "false", on: { click: function () { if (k === mode) return fit(null); mode = k; renderModes(); renderGraph(); } } }));
  });
  document.getElementById("near-label").className = "near" + (mode === "list" ? " hidden" : "");
  document.getElementById("near-text").textContent = L.nearby;
  document.getElementById("near").checked = near;
  var lg = document.getElementById("legend");
  lg.textContent = "";
  lg.setAttribute("role", "group");
  lg.setAttribute("aria-label", L.legendLabel);
  var kinds = ["memory", "wiki", "journal", "raw", "other"].filter(function (k) { return O.nodes.some(function (n) { return n.kind === k; }); });
  if (!kinds.some(function (k) { return !hidden[k]; })) hidden = {};
  kinds.forEach(function (k) {
    lg.appendChild(el("button", { type: "button", "aria-pressed": hidden[k] ? "false" : "true", on: { click: function () {
      // One kind always stays, or the graph would be empty
      if (!hidden[k] && !kinds.some(function (x) { return x !== k && !hidden[x]; })) return;
      hidden[k] = !hidden[k];
      renderModes();
      renderGraph();
      var again = lg.querySelectorAll("button")[kinds.indexOf(k)];
      if (again) again.focus();
    } } }, [el("i", { style: "background:var(--k-" + k + ")" }), L.kinds[k]]));
  });
}

// The page the graph closes in on, if any. A page outside the graph (index, log) leaves it whole
function focused() { return near && mode === "overview" && nodes[sel] ? sel : null; }
function visible() {
  var center = focused();
  var keep = center && neighbours(center);
  return O.nodes.filter(function (n) { return n.id === center || (!hidden[n.kind] && (!keep || keep.indexOf(n.id) >= 0)); });
}

function neighbours(id) {
  var out = [];
  O.edges.forEach(function (e) {
    var other = e[0] === id ? e[1] : e[1] === id ? e[0] : null;
    if (other && out.indexOf(other) < 0) out.push(other);
  });
  return out;
}

function renderGraph() {
  var graph = document.getElementById("graph");
  var list = document.getElementById("list");
  var empty = document.getElementById("empty");
  var cap = document.getElementById("caption");
  var fitBtn = document.getElementById("fit");
  fitBtn.className = "btn fit hidden";
  empty.className = "empty hidden";
  if (O.nodes.length < 3) {
    graph.className = "hidden"; list.className = "list hidden";
    empty.textContent = "";
    empty.appendChild(el("b", { text: L.emptyTitle }));
    empty.appendChild(el("span", { text: L.emptyHow }));
    empty.className = "empty";
    cap.textContent = "";
    return;
  }
  var shown = visible();
  inGraph = {};
  if (mode !== "list") shown.forEach(function (n) { inGraph[n.id] = true; });
  caption();
  if (mode === "list") {
    graph.className = "hidden";
    list.className = "list";
    shownMode = "list";
    renderList();
    return;
  }
  var modeChanged = shownMode !== mode;
  shownMode = mode;
  list.className = "list hidden";
  graph.className = "";
  fitBtn.className = "btn fit";
  fitBtn.textContent = L.fit;
  var ids = {};
  shown.forEach(function (n) { ids[n.id] = true; });
  // Reuse the node objects force-graph already placed, so nothing jumps when the data reloads
  var data = {
    nodes: shown.map(function (n) { var o = nodes[n.id] || {}; Object.keys(n).forEach(function (k) { o[k] = n[k]; }); nodes[n.id] = o; return o; }),
    links: O.edges.filter(function (e) { return ids[e[0]] && ids[e[1]]; }).map(function (e) { return { source: e[0], target: e[1] }; })
  };
  if (!G) makeGraph(graph);
  // Same pages and links as last time (back on the window, after a dismiss): leave the graph as the person left it
  var shape = (focused() ? "near" : mode) + "|" + data.nodes.map(function (n) { return n.id; }).join(",") + "|" + data.links.map(function (l) { return l.source + ">" + l.target; }).join(",");
  if (shape === lastShape) {
    redraw();
    // Back from the list or the settings: the view may still be zoomed on a fragment
    if (modeChanged) setTimeout(function () { fit(mode === "overview" ? sel : null); }, 30);
    return;
  }
  // Fit the view only when what is shown changes on purpose: first open, or another mode or centre
  if (lastShape === null || shape.split("|")[0] !== lastShape.split("|")[0] || focused()) fitSoon = true;
  lastShape = shape;
  G.width(graph.clientWidth).height(graph.clientHeight).graphData(data);
  // Warmup has placed the points already: fit now, and once more when they settle
  if (fitSoon) setTimeout(function () { fit(null); }, 30);
}

var fitSoon = false;
var lastShape = null;
var inGraph = {};      // ids the graph shows right now
var keyNav = false;    // the last input came from the keyboard, not the mouse

function caption() {
  var s = mode === "overview" ? sel : null, all = O.nodes.length, q = document.getElementById("search").value.trim().toLowerCase();
  var n = mode === "list" ? O.nodes.filter(function (x) { return !hidden[x.kind] && matches(x, q); }).length : visible().length;
  var c = document.getElementById("caption");
  c.textContent = focused() ? L.showing.near(nameOf(sel))
    : s ? (inGraph[s] ? L.showing.sel(nameOf(s), neighbours(s).length) : L.showing.out(nameOf(s)))
    : n === all ? L.showing.all(all) : L.showing.some(n, all);
  // How to read the graph, until a page is open
  if (mode === "overview" && !s) c.appendChild(el("span", { className: "help", text: near ? L.nearbyHelp : L.graphHelp }));
}

// Long titles keep their start; imported sources named "Tool folder / part" keep the part that tells them apart
function short(t) {
  if (t.length <= 22) return t;
  var i = t.lastIndexOf(" / ");
  if (i > 0) {
    var mid = t.split(" ")[0] + " \u2026" + t.slice(i);
    return mid.length <= 34 ? mid : "\u2026" + t.slice(i + 1, i + 30);
  }
  return t.slice(0, 21).trim() + "\u2026";
}

// What the graph highlights: the page under the mouse, the open page, or the keyboard's page while the graph
// has keyboard focus. A page the graph does not show (index, log) dims nothing
function lit() {
  var f = hover || sel || (keyNav && document.activeElement === document.getElementById("graph") ? cursor : null);
  return f && inGraph[f] ? f : null;
}

// Fits the whole graph, or an open page with its neighbours
function fit(id) {
  if (!G || mode === "list") return;
  var ms = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 400;
  var only = id && inGraph[id] ? neighbours(id).concat([id]) : null;
  // Zooming out stops a bit past the whole graph, so it never shrinks to a speck
  var b = G.getGraphBbox();
  if (b) G.minZoom(Math.min(1, 0.4 * Math.min(G.width() / (b.x[1] - b.x[0] || 1), G.height() / (b.y[1] - b.y[0] || 1))));
  if (!only) G.zoomToFit(ms, 90);
  else if (only.length > 1) G.zoomToFit(ms, 90, function (n) { return only.indexOf(n.id) >= 0; });
  else if (nodes[id] && nodes[id].x !== undefined) G.centerAt(nodes[id].x, nodes[id].y, ms);
}

// Labels go on top of every point, most linked first, and only where they do not cover another label
function drawLabels(ctx, scale) {
  var f = lit(), near = f ? neighbours(f).concat([f]) : null, w = G.width(), boxes = [], bg = css("--bg"), ink = css("--ink");
  // Sources show their name only under the mouse or next to the page in focus
  var list = G.graphData().nodes.filter(function (n) { return n.x !== undefined && (near ? near.indexOf(n.id) >= 0 : n.kind !== "raw"); });
  list.sort(function (a, b) { return (b.id === f) - (a.id === f) || (b.links || 0) - (a.links || 0); });
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  list.forEach(function (n) {
    var t = n.title || n.name, full = n.id === f, text = full ? t : short(t);
    ctx.font = (full ? "600 " : "") + 12 / scale + "px system-ui, sans-serif";
    var tw = ctx.measureText(text).width, r = radius(n, scale), gap = 6 / scale, h = 15 / scale, x = n.x + r + gap;
    // Near the right edge the label goes left of its point, so the column does not cut it
    if (G.graph2ScreenCoords(x + tw, n.y).x > w - 8) x = n.x - r - gap - tw;
    // A long name too wide for either side starts at the left edge instead of leaving the view
    if (G.graph2ScreenCoords(x, n.y).x < 8) x = G.screen2GraphCoords(8, 0).x;
    var b = [x - 3 / scale, n.y - h / 2, x + tw + 3 / scale, n.y + h / 2];
    if (!full && boxes.some(function (o) { return b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]; })) return;
    boxes.push(b);
    ctx.strokeStyle = bg; ctx.lineWidth = 3 / scale; ctx.strokeText(text, x, n.y);
    ctx.fillStyle = ink; ctx.fillText(text, x, n.y);
  });
}

function radius(n, scale) { return (4 + Math.sqrt(n.links || 0) * 2.4) * Math.max(0.6, Math.min(scale, 1.4)) / scale; }

function makeGraph(box) {
  var still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  G = ForceGraph()(box)
    .nodeId("id")
    .nodeLabel(null)
    .linkColor(function (l) { var f = lit(); return !f ? css("--edge") : l.source.id === f || l.target.id === f ? css("--accent") : css("--edge-dim"); })
    .linkWidth(function (l) { var f = lit(); return f && (l.source.id === f || l.target.id === f) ? 1.6 : 1; })
    .nodeCanvasObject(function (n, ctx, scale) {
      var f = lit(), near = f ? neighbours(f).concat([f]) : null, dim = near && near.indexOf(n.id) < 0, r = radius(n, scale);
      ctx.globalAlpha = dim ? 0.35 : 1;
      ctx.fillStyle = css("--k-" + n.kind);
      ctx.beginPath(); ctx.arc(n.x, n.y, r, 0, 2 * Math.PI); ctx.fill();
      if (n.id === sel || (n.id === cursor && n.id === f)) {
        ctx.strokeStyle = css("--ink"); ctx.lineWidth = 2 / scale;
        ctx.beginPath(); ctx.arc(n.x, n.y, r + 3 / scale, 0, 2 * Math.PI); ctx.stroke();
      }
      ctx.globalAlpha = 1;
    })
    .onRenderFramePre(function () { colors = {}; })
    .onRenderFramePost(drawLabels)
    .nodePointerAreaPaint(function (n, color, ctx, scale) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(n.x, n.y, radius(n, scale) + 4 / scale, 0, 2 * Math.PI); ctx.fill(); })
    .onNodeHover(function (n) { hover = n ? n.id : null; box.style.cursor = n ? "pointer" : null; redraw(); })
    .onNodeClick(function (n) { select(n.id); })
    .onBackgroundClick(function () { if (sel) select(null); })
    .warmupTicks(80)
    .cooldownTime(4000)
    .maxZoom(4)
    .onEngineStop(function () { if (fitSoon) { fitSoon = false; fit(null); } });
  // Pages with no links would drift to the edges: a pull to the middle keeps them in view, stronger
  // for them than for linked pages, which their links already hold
  var pulled = [];
  function gravity(alpha) { pulled.forEach(function (n) { var k = (n.links ? 0.02 : 0.08) * alpha; n.vx -= n.x * k; n.vy -= n.y * k; }); }
  gravity.initialize = function (list) { pulled = list; };
  G.d3Force("gravity", gravity);
  // Unlinked pages push each other less, so they gather near the rest instead of a wide ring
  G.d3Force("charge").strength(function (n) { return n.links ? -90 : -30; });
  if (still) G.warmupTicks(200).cooldownTicks(0);
  // A new window size refits once it settles, so the view never stays cut off
  var settle = null;
  new ResizeObserver(function () {
    if (!G || !box.clientWidth || (box.clientWidth === G.width() && box.clientHeight === G.height())) return;
    G.width(box.clientWidth).height(box.clientHeight);
    clearTimeout(settle);
    // force-graph sleeps once still: without the nudge the canvas keeps the old picture
    settle = setTimeout(function () { fit(mode === "overview" ? sel : null); redraw(); }, 200);
  }).observe(box);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", function () { colors = {}; redraw(); });
  box.addEventListener("pointerleave", function () { if (hover) { hover = null; redraw(); } });
  // Double click on empty space fits the view
  box.addEventListener("dblclick", function () { if (!hover) fit(null); });
}

// force-graph repaints on its own while things move; after a state change it needs a nudge
function redraw() { if (G) G.linkColor(G.linkColor()); }

function focusGraph(id) {
  var n = nodes[id];
  redraw();
  if (G && n && n.x !== undefined && mode !== "list") G.centerAt(n.x, n.y, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 400);
}

function announce() {
  var id = sel || cursor;
  document.getElementById("live").textContent = id && nodes[id] ? L.announce(nameOf(id), neighbours(id).length) : "";
}

function renderList() {
  var list = document.getElementById("list");
  var q = document.getElementById("search").value.trim().toLowerCase();
  list.textContent = "";
  caption();
  O.nodes.slice().sort(function (a, b) { return a.title.localeCompare(b.title); })
    .filter(function (n) { return !hidden[n.kind] && matches(n, q); })
    .forEach(function (n) {
      list.appendChild(el("button", { type: "button", on: { click: function () { select(n.id); } } }, [el("span", { className: "dot", style: "--k:var(--k-" + n.kind + ")" }), n.title]));
    });
}

// Arrow keys walk along the links: the neighbour closest to the arrow's direction
document.getElementById("graph").addEventListener("keydown", function (e) {
  if (!O || mode === "list" || e.target.id !== "graph") return;
  keyNav = true;
  var dirs = { ArrowRight: 0, ArrowDown: 90, ArrowLeft: 180, ArrowUp: -90 };
  if (e.key in dirs) {
    e.preventDefault();
    if (!cursor || !nodes[cursor]) { cursor = (O.nodes.slice().sort(function (a, b) { return b.links - a.links; })[0] || {}).id; }
    else {
      var from = nodes[cursor], best = null, bestDiff = 1e9;
      neighbours(cursor).forEach(function (id) {
        var to = nodes[id];
        if (!to || to.x === undefined) return;
        var a = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI, diff = Math.abs(((a - dirs[e.key] + 540) % 360) - 180);
        if (diff < bestDiff) { bestDiff = diff; best = id; }
      });
      if (best) cursor = best;
    }
    focusGraph(cursor);
    announce();
  } else if (e.key === "Enter" && cursor) { e.preventDefault(); select(cursor); }
});
document.addEventListener("keydown", function (e) { if (e.key === "Escape" && sel) select(null); });
document.getElementById("graph").addEventListener("focus", redraw);
document.addEventListener("pointerdown", function () { keyNav = false; }, true);
document.getElementById("fit").addEventListener("click", function () { fit(null); });
document.getElementById("near").addEventListener("change", function (e) { near = e.target.checked; renderGraph(); });
document.getElementById("graph").addEventListener("blur", redraw);

// Search: names that match; arrows move through them, Enter or a click picks one (ARIA combobox)
(function () {
  var input = document.getElementById("search");
  var box = document.getElementById("results");
  var found = [], at = 0;
  function close() {
    box.className = "results hidden";
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }
  function mark() {
    [].forEach.call(box.querySelectorAll("[role=option]"), function (o, i) {
      o.className = i === at ? "on" : "";
      o.setAttribute("aria-selected", i === at ? "true" : "false");
      if (i === at) { input.setAttribute("aria-activedescendant", o.id); o.scrollIntoView({ block: "nearest" }); }
    });
  }
  function pick(id) { input.value = ""; close(); if (mode === "list") renderList(); select(id); }
  input.addEventListener("input", function () {
    if (mode === "list") { renderList(); close(); return; }
    var q = input.value.trim().toLowerCase();
    // Titles that start with the words come first, shortest first
    var starts = function (n) { return n.title.toLowerCase().indexOf(q) === 0 ? 0 : 1; };
    found = q && O ? O.nodes.filter(function (n) { return matches(n, q); })
      .sort(function (a, b) { return starts(a) - starts(b) || a.title.length - b.title.length; }).slice(0, 8) : [];
    at = 0;
    box.textContent = "";
    if (!q) return close();
    found.forEach(function (n, i) {
      box.appendChild(el("div", { id: "hit-" + i, role: "option", text: n.title, on: { mousedown: function (e) { e.preventDefault(); pick(n.id); } } }));
    });
    if (!found.length) box.appendChild(el("p", { text: L.noResults }));
    box.className = "results";
    input.setAttribute("aria-expanded", found.length ? "true" : "false");
    if (found.length) mark(); else input.removeAttribute("aria-activedescendant");
  });
  input.addEventListener("keydown", function (e) {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && found.length && box.className === "results") {
      e.preventDefault();
      at = (at + (e.key === "ArrowDown" ? 1 : found.length - 1)) % found.length;
      mark();
    }
    if (e.key === "Enter" && found.length && box.className === "results") pick(found[at].id);
    // In the list the matches are the rows below, so Enter opens the first
    else if (e.key === "Enter" && mode === "list" && O) {
      var q = input.value.trim().toLowerCase();
      var first = q && O.nodes.filter(function (n) { return matches(n, q) && !hidden[n.kind]; })[0];
      if (first) pick(first.id);
    }
    // Esc here only clears the search: the open page stays open
    if (e.key === "Escape") { e.stopPropagation(); input.value = ""; found = []; close(); if (mode === "list") renderList(); }
  });
  input.addEventListener("blur", close);
  input.addEventListener("focus", function () { if (input.value.trim() && mode !== "list") input.dispatchEvent(new Event("input")); });
})();

document.getElementById("to-settings").addEventListener("click", function () { location.hash = "settings"; });
document.getElementById("update").addEventListener("click", function () { checkNow(this); });
window.addEventListener("hashchange", function () { if (S) render(); });
// Back on the window: read the memory again, an AI may have saved something meanwhile
window.addEventListener("focus", function () {
  if (!S || !S.configured || location.hash === "#settings") return;
  api("GET", "/api/state").then(function (s) { S = s; return loadOverview(); }).then(renderDash).catch(function () {});
});

function load() {
  return api("GET", "/api/state").then(function (s) {
    var was = S && S.configured;
    S = s;
    // Just set up from the welcome: straight into the dashboard
    if (S.configured && !was) O = null;
    render();
    if (!U && !pollTimer) pollUpdate();
  });
}

load().catch(function (e) {
  document.getElementById("shell").className = "shell";
  var app = document.getElementById("app");
  app.textContent = "";
  app.appendChild(el("p", { className: "note bad", text: e.message }));
});
</script>
</body>
</html>
`;
