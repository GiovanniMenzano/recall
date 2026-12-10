# Installing Recall

Recall runs on your computer and keeps your memory in a folder you choose. It works on Windows, macOS and Linux. How you install it depends on the AI app you use.

| App | How |
|---|---|
| Claude Desktop (Windows, macOS) | [Install the extension](#claude-desktop) |
| ChatGPT / Codex desktop, Cursor, VS Code, Antigravity, Gemini CLI, Copilot CLI, Windsurf, LM Studio | [Run setup once](#other-apps) |
| Claude Code | [Run setup](#other-apps), then the command it prints |

You can use more than one app with the same memory: they all read and write the same folder.

## Claude Desktop

1. Download [recall.mcpb](https://github.com/GiovanniMenzano/recall/releases/latest/download/recall.mcpb).
2. Double-click it: Claude Desktop opens and asks to install Recall. If nothing happens (on some Windows installs the file is not linked to Claude), open Claude Desktop, go to Settings, Extensions, and drag the file into that window.
3. Leave the memory folder empty: Recall uses the one you chose during setup, or `Documents/Recall` if this is your first memory. Pick a folder only if you want Claude to use a different memory from your other apps.
4. Start a new chat. Recall introduces itself and asks a couple of questions, which you can skip.

Nothing else to install: Claude Desktop brings everything Recall needs.

To remove it: Settings, Extensions, Recall, Uninstall. Your memory folder stays where it is.

## Other apps

These apps start Recall with Node.js, so you need it once.

1. Install Node.js (the LTS version):
   - Windows and macOS: download the installer from [nodejs.org](https://nodejs.org) and run it, clicking Next until it finishes.
   - Linux: install `nodejs` and `npm` from your distribution, or follow [nodejs.org/en/download](https://nodejs.org/en/download).
2. Open a terminal:
   - Windows: press the Windows key, type `PowerShell`, press Enter.
   - macOS: press Cmd+Space, type `Terminal`, press Enter.
   - Linux: open your terminal app.
3. Paste these two lines, pressing Enter after each:

   ```
   npm install -g recall-kb
   recall-kb setup
   ```

4. Setup finds the AI apps on your computer, connects Recall to each one and tells you what it did. It creates your memory in `Documents/Recall`, with pages in your computer's language.
5. Close and reopen your AI apps. Recall is there from the next chat.

Options:

- `recall-kb setup --kb <folder>` uses another folder, for example one you already have or one synced with Dropbox, OneDrive or iCloud.
- `recall-kb setup --lang it` writes the pages Recall creates in another language (`en`, `it`).
- `recall-kb setup --dry-run` shows what it would change without changing anything.
- `recall-kb setup --remove` disconnects Recall from every app. Your memory folder is not touched.

The folder and the language are saved in one settings file, `settings.json` in `%APPDATA%\Recall` on Windows, `~/Library/Application Support/Recall` on macOS and `~/.config/recall` on Linux. The apps only know how to start Recall, so to change folder you run setup again with `--kb`, and every app follows.

Setup keeps a copy of each app settings file it changes, next to the original, named `<file>.before-recall`.

### Apps that connect to an address

Some tools connect to a URL instead of starting a program. Run `recall-kb --http` and give them `http://127.0.0.1:7437/mcp` (change the port with `--port`, or with `"port"` in the settings file). Recall answers only requests from your own computer.

### Claude Code

Claude Code rewrites its own settings while it runs, so setup does not touch them. It prints a `claude mcp add ...` line instead: paste it in a terminal once.

## Updating

- Claude Desktop: download [recall.mcpb](https://github.com/GiovanniMenzano/recall/releases/latest/download/recall.mcpb) again and double-click it.
- Other apps: run `npm install -g recall-kb` again. No need to run setup again, unless you installed Node.js again in a different place.

## If something goes wrong

- **Windows says "Windows protected your PC"** when you open a downloaded file: Recall is free software and is not signed with a paid certificate. Click "More info", then "Run anyway".
- **macOS says the file cannot be opened** because the developer cannot be verified: open System Settings, Privacy & Security, scroll down and click "Open Anyway".
- **`npm` or `recall-kb` is not found**: close the terminal and open a new one after installing Node.js. On Windows, restarting the computer helps if it still fails.
- **An app does not show Recall**: quit it completely (also from the menu bar or system tray) and open it again. Then run `recall-kb setup --dry-run` to check the app was found.
- **Setup says an app was skipped**: its settings file has an error that setup will not overwrite. The message says which file; fix it in that app's settings or ask for help in an [issue](https://github.com/GiovanniMenzano/recall/issues).

## Which apps can use a local memory

Recall is a local server: it needs an app that runs on your computer. Web apps (chatgpt.com, gemini.google.com) cannot reach it today. Support for local servers in the big consumer desktop apps is still changing:

- Claude Desktop: yes, on Windows and macOS.
- ChatGPT desktop: local servers are configured through Codex; whether the normal chat can use them depends on the version.
- Gemini and Copilot desktop apps: not yet on every system.

A remote version of Recall, for web and mobile apps, is planned after the first release.
