// Based on Vencord src/main/patcher.ts, GPL-3.0-or-later.
import electron, { app, type BrowserWindowConstructorOptions } from "electron";
import { existsSync } from "fs";
import { createRequire } from "module";
import { dirname, join } from "path";

// first, so it saves what the others say as they load
import "./logFile.ts";
import { patchedProtocol } from "./filePatcher.ts";
import "./ipc.ts";
import "./nativePlugins.ts";
import { hookUpdates } from "./updateHook.ts";
import { startUpdater } from "./updater.ts";

console.log("[MedalMod] Starting up...");

// We are loaded from resources/app/index.js; Medal's app was renamed to _app.asar so Electron picks us instead
const asarPath = join(dirname(require.main!.filename), "..", "_app.asar");
const medalPkg = require(join(asarPath, "package.json"));
require.main!.filename = join(asarPath, medalPkg.main);
// @ts-expect-error untyped
app.setAppPath(asarPath);

// for plugin development: a `.remote-debugging` file next to MedalMod's dist folder (the source checkout
// for dev installs) opens Chrome DevTools Protocol on 127.0.0.1:9222, so tools can inspect Medal's windows
if (existsSync(join(__dirname, "..", ".remote-debugging"))) app.commandLine.appendSwitch("remote-debugging-port", "9222");
// Electron took name/version from our loader's package.json; Medal's updater and telemetry need its own
// @ts-expect-error untyped
app.setVersion?.(medalPkg.version);

class BrowserWindow extends electron.BrowserWindow {
    constructor(options: BrowserWindowConstructorOptions) {
        const wp = options?.webPreferences;
        if (wp?.preload && wp.additionalArguments?.includes("--renderer_name=main")) {
            process.env.MEDALMOD_ORIG_PRELOAD = wp.preload;
            wp.preload = join(__dirname, "preload.js");
            // our preload require()s Medal's, which a sandboxed preload cannot do
            wp.sandbox = false;
        }
        super(options);
    }
}
Object.assign(BrowserWindow, electron.BrowserWindow);
// esbuild may rename the class, which would drop it from getFocusedWindow()
Object.defineProperty(BrowserWindow, "name", { value: "BrowserWindow", configurable: true });

const electronPath = require.resolve("electron");
delete require.cache[electronPath]!.exports;
require.cache[electronPath]!.exports = { ...electron, BrowserWindow, protocol: patchedProtocol };

// (on Linux medaltv-linux updates Medal, and there's no velopack)
if (process.platform === "win32") try {
    hookUpdates(createRequire(require.main!.filename)("velopack"));
} catch (e) {
    console.error("[MedalMod] Could not hook Medal's updater; MedalMod will need a manual Repair after updates", e);
}

try {
    startUpdater();
} catch (e) {
    console.error("[MedalMod] Could not start the updater", e);
}

console.log("[MedalMod] Loading Medal from", asarPath);
// tells the loader that errors from here on are Medal's, so it must not start Medal a second time
(global as any).__medalModStartedMedal = true;
require(require.main!.filename);
