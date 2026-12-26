# Installing Recall

Recall runs on your computer and keeps your memory in a folder you choose. It works on Windows, macOS and Linux, and you do not need to install anything else: Recall is a single file with everything inside.

It connects Claude Desktop, Claude Code, ChatGPT / Codex desktop, Cursor, VS Code, Antigravity, Gemini CLI, Copilot CLI, Windsurf and LM Studio. Every app uses the same memory: they all read and write the same folder.

## Install

### Windows

1. Download [recall-windows-x64.exe](https://github.com/jreloaded/recall/releases/latest/download/recall-windows-x64.exe).
2. Double-click it. Windows may say "Windows protected your PC": Recall is free software and not signed yet, so click "More info", then "Run anyway".
3. Recall opens its page in your browser. Choose where to keep the memory (`Documents\Recall` is fine), check the AI apps to connect, and click Start.
4. Close and reopen your AI apps. Recall is there from the next chat.

Recall copies itself to `%LOCALAPPDATA%\Programs\Recall`, so you can delete the downloaded file. A small black window stays open while the page is open: close it when you are done, your AI apps keep using Recall without it.

### macOS (Apple Silicon)

1. Download [recall-macos-arm64](https://github.com/jreloaded/recall/releases/latest/download/recall-macos-arm64).
2. Open Terminal (Cmd+Space, type `Terminal`, Enter) and paste:

   ```
   chmod +x ~/Downloads/recall-macos-arm64 && ~/Downloads/recall-macos-arm64
   ```

3. macOS blocks it the first time because Recall is not signed yet. Open System Settings, Privacy & Security, scroll down, click "Allow Anyway", then paste the line again and choose "Open".
4. Recall opens its page in your browser: continue from step 3 of Windows.

Recall copies itself to `~/Library/Application Support/Recall/bin`.

### Linux

1. Download [recall-linux-x64](https://github.com/jreloaded/recall/releases/latest/download/recall-linux-x64).
2. In a terminal:

   ```
   chmod +x ~/Downloads/recall-linux-x64 && ~/Downloads/recall-linux-x64
   ```

3. Recall opens its page in your browser: continue from step 3 of Windows. Start it from a terminal, not with a double-click in the file manager: without a terminal Recall thinks an AI app started it and waits for one.

Recall copies itself to `~/.local/share/recall/bin`.

## The dashboard

Open Recall again (the same file, or the copy it installed) whenever you want to:

- see where your memory is and how many pages it has;
- change folder: if the new folder is empty Recall can move your memory there (it copies everything, checks it, then removes the old copy), or start a new one. It never mixes two memories;
- change the language of the pages Recall creates;
- connect or disconnect each AI app with a switch;
- copy the command for Claude Code, when Recall does not find `claude` on your computer and cannot show a switch.

After a change, quit your AI apps completely, also from the icon near the clock, and open them again.

The settings live in one file, `settings.json`, in `%APPDATA%\Recall` on Windows, `~/Library/Application Support/Recall` on macOS and `~/.config/recall` on Linux. The apps only know where Recall is, so when the folder changes they all follow. Recall keeps a copy of each app settings file it changes, next to the original, named `<file>.before-recall`.

## Updating

- The single-file Recall updates itself from the dashboard. It checks once a day, and you choose in Settings, Updates: automatic, notify only, or off. "Check for updates" at the top of the dashboard checks right away, and installs only if you say so. After an update, reopen your AI apps to use the new version.
- You can still download the new file and open it: it replaces the installed copy. An older file never replaces a newer installed one: Recall opens the installed one instead.
- Up to 0.8.1 Claude Desktop used a separate extension. If you installed it, remove it in Claude Desktop, Settings, Extensions, then turn on Claude Desktop in the dashboard.

## From a terminal

The installed Recall also takes commands. Run it with its full path, for example `& "$env:LOCALAPPDATA\Programs\Recall\recall.exe" setup` in PowerShell, or `~/.local/share/recall/bin/recall setup` on Linux.

- `setup [--kb <folder>] [--lang en|it] [--dry-run]` chooses the folder and connects every app it finds; `setup --remove` disconnects them. The memory is not touched.
- `dashboard` opens the dashboard; `serve` always serves over stdio.
- `--http [--port <n>]` serves the memory on `http://127.0.0.1:7437/mcp` for tools that connect to a URL. While the dashboard is open, the same address works too. Recall answers only requests from your own computer.
- `--kb` and `RECALL_KB` override the folder in the settings, for example to keep two memories.

To run it from the source you need Node.js 20 or newer: `npm ci`, `npm run build`, `npm start`.

Claude Code rewrites its own settings while it runs, so Recall never edits them. When the `claude` command is on the PATH or in `~/.local/bin`, the dashboard switch runs `claude mcp add` and `claude mcp remove` for you, so Claude Code writes its own settings. Otherwise copy the `claude mcp add ...` command from the dashboard, or from the output of setup.

## If something goes wrong

- **An app does not show Recall**: quit it completely (also from the menu bar or system tray) and open it again. Then open the dashboard and check the app is "Connected".
- **An app cannot be connected**: its settings file has an error that Recall will not overwrite. The message says which file; fix it in that app's settings or ask for help in an [issue](https://github.com/jreloaded/recall/issues).
- **The page says it has expired**: open Recall again, it gives the page a new address.

## Which apps can use a local memory

Recall is a local server: it needs an app that runs on your computer. Web apps (chatgpt.com, gemini.google.com) cannot reach it today. Support for local servers in the big consumer desktop apps is still changing:

- Claude Desktop: yes, on Windows and macOS.
- ChatGPT desktop: local servers are configured through Codex; whether the normal chat can use them depends on the version.
- Gemini and Copilot desktop apps: not yet on every system.

A remote version of Recall, for web and mobile apps, is planned after the first release.
