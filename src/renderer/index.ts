import { isEnabled, type Plugin, runUserPlugin, type Settings } from "../shared/definePlugin.ts";
import type { MedalModNative as Native } from "../preload.ts";
import builtinPlugins from "../plugins/index.ts";
import { findExport, getMedal, getSettingsUI, loadChunk } from "./medal.ts";

declare global {
    var MedalModNative: Native;
    var MedalMod: {
        plugins: Record<string, Plugin>;
        settings: Settings;
        /** Medal's own React, set by the CoreAPI plugin once its chunk loads */
        React: any;
        isEnabled(p: Plugin): boolean;
        saveSettings(): Promise<void>;
        // exposed so drop-in plugins, which cannot import, get the same helpers as built-in ones
        loadChunk: typeof loadChunk;
        findExport: typeof findExport;
        getSettingsUI: typeof getSettingsUI;
        getMedal: typeof getMedal;
    };
    /** Drop-in plugins from %APPDATA%\MedalMod\plugins, prepended to this script by the main process */
    var __medalModUserPlugins: [string, (definePlugin: (p: Plugin) => void) => void][] | undefined;
}

const settings = MedalModNative.getSettings();
const userPlugins = (globalThis.__medalModUserPlugins ?? []).flatMap(([file, body]) => runUserPlugin(file, body) ?? []);
const plugins = [...builtinPlugins, ...userPlugins];

// native code lives in the main process; here each native function becomes an IPC call to it
for (const p of plugins) {
    if (!p.native) continue;
    p.native = Object.fromEntries(Object.keys(p.native)
        .filter(fn => fn !== "start")
        .map(fn => [fn, (...args: unknown[]) => MedalModNative.callNative(p.name, fn, args)]));
}

window.MedalMod = {
    plugins: Object.fromEntries(plugins.map(p => [p.name, p])),
    settings,
    React: null,
    isEnabled: p => isEnabled(p, settings),
    saveSettings: () => MedalModNative.setSettings(settings),
    loadChunk,
    findExport,
    getSettingsUI,
    getMedal,
};

for (const p of plugins) {
    if (!isEnabled(p, settings)) continue;
    try {
        p.start?.();
    } catch (e) {
        console.error(`[MedalMod] Failed to start ${p.name}`, e);
    }
}

console.log(`[MedalMod] Renderer ready, ${plugins.filter(p => isEnabled(p, settings)).length} plugins enabled`);
