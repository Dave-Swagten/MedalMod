import { ipcMain } from "electron";

import { isEnabled, optionsProxy, type Plugin } from "../shared/definePlugin.ts";
import { IPC } from "../shared/ipc.ts";
import plugins from "../plugins/index.ts";
import { readSettings } from "./paths.ts";
import { userPlugins } from "./userPlugins.ts";

const byName: Record<string, Plugin> = Object.fromEntries([...plugins, ...userPlugins].map(p => [p.name, p]));

// `this.settings` in native code: read from disk each time, so changes made on the Plugins page apply right away
for (const p of Object.values(byName)) {
    if (p.native) Object.defineProperty(p.native, "settings", { value: optionsProxy(p, readSettings), enumerable: false });
}

// native start() runs before Medal's own code, so it can hook things Medal sets up later
const settings = readSettings();
for (const p of Object.values(byName)) {
    if (!p.native?.start || !isEnabled(p, settings)) continue;
    try {
        p.native.start();
        console.log(`[MedalMod] Started native code of ${p.name}`);
    } catch (e) {
        console.error(`[MedalMod] Native start of ${p.name} failed`, e);
    }
}

ipcMain.handle(IPC.CALL_NATIVE, (_, plugin: string, fn: string, args: unknown[]) => {
    const p = byName[plugin];
    const target = p?.native?.[fn];
    if (fn === "start" || typeof target !== "function") throw new Error(`${plugin} has no native function ${fn}`);
    // checked per call: a disabled plugin's native code must not run, even if its renderer code still does
    if (!isEnabled(p, readSettings())) throw new Error(`${plugin} is turned off`);
    return target.apply(p.native, args);
});
