# MedalMod

An unofficial, Vencord-style client mod for the Medal.tv desktop app: plugins that regex-patch Medal's frontend, themes and QuickCSS, and a **MedalMod** category in Medal's settings, built from Medal's own settings components.

Docs: [dave-swagten.github.io/MedalMod](https://dave-swagten.github.io/MedalMod/). Questions, help and plugin ideas: [MedalMod Discord](https://discord.gg/mXCenfP9kk). Bugs: [GitHub issues](https://github.com/Dave-Swagten/MedalMod/issues).

> [!WARNING]
> MedalMod is not made, endorsed or supported by Medal. Modifying the Medal app may go against
> [Medal's Terms](https://medal.tv/terms), under which Medal can suspend or delete accounts. Use it at your own
> risk. A Medal update can break plugins at any time; please report that here, not to Medal's support.
> MedalMod contains none of Medal's code: it changes Medal's app on your PC as it runs.

## Install

### Windows

Run `MedalModPatcher.exe` and click **Install**. The patcher also offers **Repair** and **Uninstall**. It needs the .NET 8 Desktop Runtime.

Medal updates replace its whole install folder. MedalMod hooks Medal's updater and lets the patcher repair itself after every update, then restarts Medal. If Medal was reinstalled from scratch, open the patcher and click **Repair**.

Your data lives in `%APPDATA%\MedalMod`, which updates and reinstalls never touch:
- `settings.json`
- `quickCss.css`
- `themes\*.css`, which you toggle under Settings > MedalMod > Themes
- `plugins\*.js`, drop-in plugins (see below)

More in the docs: [Installing MedalMod](https://dave-swagten.github.io/MedalMod/installing/) and [Adding Plugins & Themes](https://dave-swagten.github.io/MedalMod/installing/plugins-and-themes/).

### Linux

Medal has no Linux app; [medaltv-linux](https://github.com/Dave-Swagten/medaltv-linux) runs Medal's Windows app on
Linux and installs MedalMod with it (the latest release here, built from `main`). Your data lives in `~/.config/MedalMod`.
Medal records clips there with its own hotkey and settings, through gpu-screen-recorder. The **ClipFolderImport**
plugin adds clips from other recorders (OBS, gpu-screen-recorder's own app) that are saved into a folder.

## Develop

```
npm install
npm run build        # esbuild -> dist/, then dotnet publish -> release/MedalModPatcher.exe
npm run inject       # install, loading MedalMod straight from dist/ (Medal must be closed)
npm run watch        # rebuild dist/ on save; restart Medal to load it
npm run uninject
npm test             # patch engine tests
npm run typecheck
```

Requires Node and the .NET 8 SDK. Details: [Building from Source](https://dave-swagten.github.io/MedalMod/installing/from-source/).

## Docs

The full documentation (installing, writing plugins and themes, finding your way around Medal's code) is at **https://dave-swagten.github.io/MedalMod/**.

It is a Starlight site in [docs/](docs/), published to GitHub Pages whenever `docs/` changes on `main`. Run it locally with the commands below, then open http://localhost:4321/MedalMod/. Links between pages include `/MedalMod`, e.g. `[Patches](/MedalMod/plugins/patches/)`.

```
npm --prefix docs install
npm run docs
```

## How it works

- The patcher renames `resources\app.asar` (and `.unpacked`) to `_app.asar` and writes a two-file loader in `resources\app`. Electron then loads MedalMod's `main.js`, which hands control back to Medal's real code. [patcher/Installer.cs](patcher/Installer.cs)
- `src/main/index.ts` swaps Electron's `BrowserWindow` (so MedalMod's preload runs in the main window) and `protocol` (so Medal's `file://` handler is wrapped).
- `src/main/filePatcher.ts` regex-patches `renderer.min.js` and `chunks/renderer-*.js` as they are served. Medal's frontend is Vite/Rolldown ES modules, not webpack, so whole files are patched.
- `src/main/updateHook.ts` makes Velopack apply updates without restarting, then starts `MedalModPatcher.exe --repair --wait --launch`.
- `src/renderer/medal.ts` loads Medal's chunks by their stable file names and picks components by a snippet of their code, so nothing depends on minified export names.

The docs explain Medal's side: [How Medal's Code Is Structured](https://dave-swagten.github.io/MedalMod/medal-code/) and [Finding Code](https://dave-swagten.github.io/MedalMod/medal-code/find-code/).

## Writing a plugin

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

In short:

**Built-in:** add a folder in `src/plugins/` and list it in `src/plugins/index.ts`.

**Drop-in:** put a `.js` file in `%APPDATA%\MedalMod\plugins` and restart Medal. It is the same object, without imports:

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
- `MedalMod.React` is Medal's own React.
- Patches apply when Medal loads its files, so turning a patching plugin on or off needs a restart (the Plugins page offers one). A patch that stops matching after a Medal update is flagged on the Plugins page.
- Patches are applied in the main process too, so keep DOM and React code inside functions.
- Debug: start `current\Medal.exe --remote-debugging-port=9222` and attach Chrome DevTools via `chrome://inspect`. Add `--inspect=9229` for the main process. See [Finding Code](https://dave-swagten.github.io/MedalMod/medal-code/find-code/).
