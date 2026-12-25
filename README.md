<p align="center">
  <a href="https://dave-swagten.github.io/MedalMod/"><img src="assets/banner.svg" alt="MedalMod: plugins and themes for the Medal desktop app" width="100%"></a>
</p>

<p align="center">
  <b>An unofficial client mod for the Medal.tv desktop app.</b><br>
  Plugins that change how Medal works, themes that change how it looks, all set up from Medal's own settings.
</p>

<p align="center">
  <a href="https://github.com/Dave-Swagten/MedalMod/releases/latest"><img src="https://img.shields.io/github/v/release/Dave-Swagten/MedalMod?style=flat-square&labelColor=14160f&color=b8e63c&label=release" alt="Latest release"></a>
  <a href="https://github.com/Dave-Swagten/MedalMod/releases"><img src="https://img.shields.io/github/downloads/Dave-Swagten/MedalMod/total?style=flat-square&labelColor=14160f&color=b8e63c" alt="Downloads"></a>
  <a href="https://github.com/Dave-Swagten/MedalMod/stargazers"><img src="https://img.shields.io/github/stars/Dave-Swagten/MedalMod?style=flat-square&labelColor=14160f&color=b8e63c&logo=github&logoColor=white" alt="Stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-b8e63c?style=flat-square&labelColor=14160f" alt="License: GPL-3.0"></a>
  <a href="https://discord.gg/mXCenfP9kk"><img src="https://img.shields.io/badge/Discord-join-5865F2?style=flat-square&labelColor=14160f&logo=discord&logoColor=white" alt="Discord"></a>
</p>

<p align="center">
  <a href="#-install">Install</a> &nbsp;•&nbsp;
  <a href="#-built-in">Built in</a> &nbsp;•&nbsp;
  <a href="#-themes">Themes</a> &nbsp;•&nbsp;
  <a href="#-writing-a-plugin">Write a plugin</a> &nbsp;•&nbsp;
  <a href="https://dave-swagten.github.io/MedalMod/">Docs</a> &nbsp;•&nbsp;
  <a href="https://discord.gg/mXCenfP9kk">Discord</a>
</p>

<p align="center">
  <img src="assets/plugins.png" alt="MedalMod's Plugins page inside Medal's settings" width="100%">
</p>

<table>
  <tr>
    <td width="33%" valign="top">
      <img src="assets/icons/plug.svg" width="40" alt=""><br>
      <b>Plugins</b><br>
      <sub>Small add-ons that change Medal's own code as it loads. Turn each one on or off with a switch.</sub>
    </td>
    <td width="33%" valign="top">
      <img src="assets/icons/ban.svg" width="40" alt=""><br>
      <b>No ads</b><br>
      <sub>AdBlock removes Medal's ads, and the empty space and "Remove Ads" buttons around them. On from the start.</sub>
    </td>
    <td width="33%" valign="top">
      <img src="assets/icons/eye-off.svg" width="40" alt=""><br>
      <b>No tracking</b><br>
      <sub>NoTelemetry stops analytics, session recordings and crash reports. Also on from the start.</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" valign="top">
      <img src="assets/icons/palette.svg" width="40" alt=""><br>
      <b>Themes</b><br>
      <sub>OLED, Catppuccin, Nord, Dracula, Gruvbox, Tokyo Night and Rosé Pine, each with an accent of your choice, or any <code>.css</code> file of your own.</sub>
    </td>
    <td width="33%" valign="top">
      <img src="assets/icons/code.svg" width="40" alt=""><br>
      <b>QuickCSS</b><br>
      <sub>Your own CSS tweaks, edited right in Medal's settings and applied the moment you save.</sub>
    </td>
    <td width="33%" valign="top">
      <img src="assets/icons/refresh.svg" width="40" alt=""><br>
      <b>Survives updates</b><br>
      <sub>MedalMod repairs itself after every Medal update. Your settings, themes and plugins stay.</sub>
    </td>
  </tr>
</table>

> [!WARNING]
> MedalMod is not made, endorsed or supported by Medal. Modifying the Medal app may go against
> [Medal's Terms](https://medal.tv/terms), under which Medal can suspend or delete accounts. Use it at your own
> risk. A Medal update can break plugins at any time; please report that here, not to Medal's support.
> MedalMod contains none of Medal's code: it changes Medal's app on your PC as it runs.

## 📦 Install

<table>
  <tr>
    <th align="left" width="50%">🪟 Windows</th>
    <th align="left" width="50%">🐧 Linux</th>
  </tr>
  <tr>
    <td valign="top">
      1. Download <code>MedalModPatcher.exe</code> from the <a href="https://github.com/Dave-Swagten/MedalMod/releases/latest">latest release</a>.<br>
      2. Run it and click <b>Install</b>.<br>
      3. Open Medal: you'll find <b>MedalMod</b> at the top of its settings.<br><br>
      <sub>Needs the .NET 8 Desktop Runtime. The patcher also offers <b>Repair</b> and <b>Uninstall</b>.</sub>
    </td>
    <td valign="top">
      Medal has no Linux app. <a href="https://github.com/Dave-Swagten/medaltv-linux"><b>medaltv-linux</b></a> runs Medal's
      Windows app on Linux and installs MedalMod with it, so there's nothing else to do.<br><br>
      <sub>Medal records clips there with its own hotkey, through gpu-screen-recorder. <a href="https://www.youtube.com/watch?v=wJdrtv_thsE">See it in one minute</a>.</sub>
    </td>
  </tr>
</table>

Medal updates replace its whole install folder. MedalMod hooks Medal's updater, repairs itself after every update and
restarts Medal. If Medal was reinstalled from scratch, open the patcher and click **Repair**.

MedalMod updates itself too. On Windows it downloads new releases in the background and asks you to restart Medal
(turn that off under Settings › MedalMod › Updates). On Linux, medaltv-linux updates it every time Medal starts.

Your own files live in `%APPDATA%\MedalMod` on Windows and `~/.config/MedalMod` on Linux. Updates and reinstalls never touch them:

| File | What it is |
| --- | --- |
| `settings.json` | Which plugins and themes are on, and their settings |
| `quickCss.css` | Your QuickCSS |
| `themes/*.css` | Your themes, turned on under Settings › MedalMod › Themes |
| `plugins/*.js` | Drop-in plugins (see [Writing a plugin](#-writing-a-plugin)) |

Something not working? **Share logs** on the Overview page makes one file with your system, the problems it found, your
plugins and what the last two runs said, without your personal data. Read it through, then drop it in a post in #help on
[Discord](https://discord.gg/mXCenfP9kk). Nothing is sent by itself.

More in the docs: [Installing MedalMod](https://dave-swagten.github.io/MedalMod/installing/) and [Adding Plugins & Themes](https://dave-swagten.github.io/MedalMod/installing/plugins-and-themes/).

## 🧩 Built in

| Plugin | What it does |
| --- | --- |
| **AdBlock** | Removes the ads in Medal, along with the space and "Remove Ads" buttons around them. On by default. |
| **NoTelemetry** | Stops Medal sending analytics, session recordings and crash reports (Amplitude, Sentry, LaunchDarkly events). Medal's feature flags still load. On by default. |
| **ClipFolderImport** | Adds every video saved into a folder to your Medal library, e.g. clips from OBS or gpu-screen-recorder. |
| **ArrowSeek** | In the clip player, Left and Right skip back and forward in the clip, and Up and Down go to the previous and next clip. |
| **OfflinePlayback** | Clips saved on your PC already play offline. Clips that only live on Medal's servers can't, and with this on the player says so instead of loading forever. |
| **BulkDownload** | Downloads lots of clips from your Medal cloud at once, picked by year and game, under **Library › More › Bulk download**. Clips that fail are tried again, and running it again only gets what's missing. On by default. |
| **LinuxPresence** | Linux only. Your Discord status says you're using Medal on Linux, and Medal's "Download Medal" button becomes "Get Medal on Linux", linking to Medaltv-Linux, as do the game and Medal icons. On by default. |

More plugins are a click away in the **Browse** tab: the [plugin store](https://github.com/Dave-Swagten/MedalMod-Plugins), where anyone can [publish a plugin](https://github.com/Dave-Swagten/MedalMod-Plugins/blob/main/CONTRIBUTING.md). Every plugin there is reviewed and tried in Medal before it's listed. Plugins you install, or add yourself, show up below the built-in ones, under **Your plugins**.

The **Overview** page lets you pick the page Medal starts on (Library, Favorites, Games and so on) and shows what's new in recent MedalMod versions (on Linux, Medaltv-Linux's too).

## 🎨 Themes

<p align="center">
  <img src="assets/themes.png" alt="The Themes page with Catppuccin Mocha turned on" width="100%">
</p>

Click a theme on **Settings › MedalMod › Themes** and it applies right away, no restart:

- **Built-in themes**: OLED, Catppuccin (Latte, Frappé, Macchiato, Mocha), Nord, Dracula, Gruvbox, Tokyo Night, Rosé Pine and Rosé Pine Dawn, each with its own accent colours in place of Medal's green.
- **Your own themes**: put a `.css` file in the themes folder. They go on top of the colours above and can be combined.
- **QuickCSS** for small tweaks, applied after every theme.

Medal's colours are CSS variables like `--color-brand-primary-400`; see [Writing Themes](https://dave-swagten.github.io/MedalMod/plugins/themes/).

## 🛠️ Writing a plugin

**Drop-in:** put a `.js` file in the `plugins` folder; it shows up on the Plugins page right away (plugins with patches or native code need a restart). **Built-in:** add a folder in `src/plugins/` and list it in `src/plugins/index.ts`.

```js
definePlugin({
    name: "MyPlugin",
    description: "...",
    patches: [{
        find: "a string unique to one file",   // picks the file
        replacement: { match: /\(0,\i\.jsx\)\(\i,/, replace: "$self.wrap(...)" },
    }],
    start() { },   // renderer, at startup or when enabled
    stop() { },
});
```

- `\i` matches a minified identifier, `$self` is your plugin object, and `$1` etc. are capture groups.
- Keep `find` specific: it applies to every file that contains it.
- `MedalMod.React` is Medal's own React, and `MedalMod.getSettingsUI()` gives you Medal's own buttons, switches and dialogs.
- Patches apply when Medal loads its files, so turning a patching plugin on or off needs a restart (the Plugins page offers one). A patch that stops matching after a Medal update is flagged on the Plugins page.

The [plugin docs](https://dave-swagten.github.io/MedalMod/plugins/) go through it step by step:

| Page | What it covers |
| --- | --- |
| [Basic Plugin Setup](https://dave-swagten.github.io/MedalMod/plugins/) | The structure of a plugin |
| [Patches](https://dave-swagten.github.io/MedalMod/plugins/patches/) | `find`, `match`, `replace`, `\i`, `$self`, and checking that a patch still applies |
| [Plugin Settings](https://dave-swagten.github.io/MedalMod/plugins/options/) | Settings users change on the Plugins page |
| [Using Medal's UI](https://dave-swagten.github.io/MedalMod/plugins/medal-ui/) | Building settings and panels from Medal's own components |
| [Medal's APIs](https://dave-swagten.github.io/MedalMod/plugins/medal-apis/) | The globals and helpers Medal itself provides |
| [Events & Clips](https://dave-swagten.github.io/MedalMod/plugins/events-and-clips/) | React to new clips and games; read or change the clip library |
| [Native Code](https://dave-swagten.github.io/MedalMod/plugins/native/) | Code in Medal's main process, with full access to the PC |
| [Writing Themes](https://dave-swagten.github.io/MedalMod/plugins/themes/) | Themes and QuickCSS |
| [Example: AdBlock](https://dave-swagten.github.io/MedalMod/plugins/example-adblock/) | A whole plugin, from finding the code to the patch |

**Share it:** publish your plugin in the [plugin store](https://github.com/Dave-Swagten/MedalMod-Plugins) with a pull request, and everyone can install it from the **Browse** tab. [CONTRIBUTING.md](https://github.com/Dave-Swagten/MedalMod-Plugins/blob/main/CONTRIBUTING.md) explains how.

To debug, start `current\Medal.exe --remote-debugging-port=9222` and attach Chrome DevTools via `chrome://inspect`
(add `--inspect=9229` for the main process). See [Finding Code](https://dave-swagten.github.io/MedalMod/medal-code/find-code/).

## 💻 Develop

```sh
npm install
npm run build        # esbuild -> dist/, then dotnet publish -> release/MedalModPatcher.exe
npm run inject       # install, loading MedalMod straight from dist/ (Medal must be closed)
npm run watch        # rebuild dist/ on save; restart Medal to load it
npm run uninject
npm test             # patch engine tests
npm run typecheck
```

Requires Node and the .NET 8 SDK. Details: [Building from Source](https://dave-swagten.github.io/MedalMod/installing/from-source/).

The docs are a Starlight site in [docs/](docs/), published to GitHub Pages whenever `docs/` changes on `main`.
Run them with `npm --prefix docs install` and `npm run docs`, then open http://localhost:4321/MedalMod/.
Links between pages include `/MedalMod`, e.g. `[Patches](/MedalMod/plugins/patches/)`.

<details>
<summary><b>How it works</b></summary>
<br>

- The patcher renames `resources\app.asar` (and `.unpacked`) to `_app.asar` and writes a two-file loader in `resources\app`. Electron then loads MedalMod's `main.js`, which hands control back to Medal's real code. [patcher/Installer.cs](patcher/Installer.cs)
- `src/main/index.ts` swaps Electron's `BrowserWindow` (so MedalMod's preload runs in the main window) and `protocol` (so Medal's `file://` handler is wrapped).
- `src/main/filePatcher.ts` regex-patches `renderer.min.js` and `chunks/renderer-*.js` as they are served. Medal's frontend is Vite/Rolldown ES modules, not webpack, so whole files are patched.
- `src/main/updateHook.ts` makes Velopack apply updates without restarting, then starts `MedalModPatcher.exe --repair --wait --launch`.
- `src/renderer/medal.ts` loads Medal's chunks by their stable file names and picks components by a snippet of their code, so nothing depends on minified export names.

The docs explain Medal's side: [How Medal's Code Is Structured](https://dave-swagten.github.io/MedalMod/medal-code/) and [Finding Code](https://dave-swagten.github.io/MedalMod/medal-code/find-code/).

</details>

## 💬 Community

Questions, help and plugin ideas: **[MedalMod Discord](https://discord.gg/mXCenfP9kk)**. Bugs: [GitHub issues](https://github.com/Dave-Swagten/MedalMod/issues).

## ⚖️ Legal

- MedalMod is an independent, unofficial project. It is not affiliated with, made, endorsed or supported by
  Medal B.V.
- Medal and Medal.tv are trademarks of Medal B.V. The name is used only to say which app MedalMod works with.
  MedalMod's logo and artwork are its own, not Medal's.
- This repo and its releases contain none of Medal's code, files, artwork or other assets. MedalMod changes the
  Medal app already installed on your PC, in memory as it runs. Medal's own files keep their contents (the patcher only renames `app.asar` so MedalMod's
  loader starts first).
- Using it needs your own Medal account and follows Medal's terms for that account; see the warning above.
- **From Medal?** If something here concerns you, please [open an issue](https://github.com/Dave-Swagten/MedalMod/issues)
  or reach out on [Discord](https://discord.gg/mXCenfP9kk), and it will be looked at and answered.

[GPL-3.0](LICENSE). Medal itself is Medal B.V.'s and is not covered by this license.

<p align="center"><br><img src="assets/logo.svg" width="48" alt="MedalMod"></p>
