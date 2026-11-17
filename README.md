# MedalMod

A Vencord-style client mod for the Medal.tv desktop app: plugins that regex-patch Medal's frontend, themes and QuickCSS, and a **MedalMod** category in Medal's settings, built from Medal's own settings components.

## Install

Run `MedalModPatcher.exe` and click **Install**. The patcher also offers **Repair** and **Uninstall**. It needs the .NET 8 Desktop Runtime.

Medal updates replace its whole install folder. MedalMod hooks Medal's updater and lets the patcher repair itself after every update, then restarts Medal. If Medal was reinstalled from scratch, open the patcher and click **Repair**.

Your data lives in `%APPDATA%\MedalMod`, which updates and reinstalls never touch:
- `settings.json`
- `quickCss.css`
- `themes\*.css`, which you toggle under Settings > MedalMod > Themes
- `plugins\*.js`, drop-in plugins (see below)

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

Requires Node and the .NET 8 SDK.

## Docs

The full documentation (installing, writing plugins and themes, finding your way around Medal's code) is a Starlight site in [docs/](docs/). Run it locally with:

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

## Writing a plugin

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
- Debug: start `current\Medal.exe --remote-debugging-port=9222` and attach Chrome DevTools via `chrome://inspect`. Add `--inspect=9229` for the main process.
