import { isEnabled, optionsProxy, type Plugin, runUserPlugin, type Settings } from "../shared/definePlugin.ts";
import type { MedalModNative as Native } from "../preload.ts";
import builtinPlugins from "../plugins/index.ts";
import { clips, events } from "./api.ts";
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
        /** Starts or stops a plugin now (its `start`/`stop` and `events`); does not change whether it is enabled */
        startPlugin(p: Plugin): void;
        stopPlugin(p: Plugin): void;
        /** Medal's main-process events and runtime state */
        events: typeof events;
        /** Medal's clip database */
        clips: typeof clips;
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

// `this.settings` for each plugin: option values with defaults filled in
for (const p of plugins) p.settings = optionsProxy(p, () => settings, () => void MedalModNative.setSettings(settings));

// unsubscribe functions for each running plugin's `events`
const subscriptions = new Map<Plugin, (() => void)[]>();

function startPlugin(p: Plugin) {
    try {
        p.start?.();
    } catch (e) {
        console.error(`[MedalMod] Failed to start ${p.name}`, e);
    }
    if (p.events && !subscriptions.has(p)) {
        subscriptions.set(p, Object.entries(p.events).map(([event, listener]) => events.on(event, payload => {
            try {
                listener!.call(p, payload);
            } catch (e) {
                console.error(`[MedalMod] ${p.name} failed handling ${event}`, e);
            }
        })));
    }
}

function stopPlugin(p: Plugin) {
    for (const off of subscriptions.get(p) ?? []) off();
    subscriptions.delete(p);
    try {
        p.stop?.();
    } catch (e) {
        console.error(`[MedalMod] Failed to stop ${p.name}`, e);
    }
}

window.MedalMod = {
    plugins: Object.fromEntries(plugins.map(p => [p.name, p])),
    settings,
    React: null,
    isEnabled: p => isEnabled(p, settings),
    saveSettings: () => MedalModNative.setSettings(settings),
    startPlugin,
    stopPlugin,
    events,
    clips,
    loadChunk,
    findExport,
    getSettingsUI,
    getMedal,
};

for (const p of plugins) if (isEnabled(p, settings)) startPlugin(p);

console.log(`[MedalMod] Renderer ready, ${plugins.filter(p => isEnabled(p, settings)).length} plugins enabled`);
