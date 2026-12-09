import { isEnabled, optionsProxy, type Plugin, runUserPlugin, type Settings, waitingForRestart } from "../shared/definePlugin.ts";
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
        /** Calls `cb` when plugins in the plugins folder are added, changed or removed; returns a function that stops it */
        onPluginsChanged(cb: () => void): () => void;
    };
    /**
     * Drop-in plugins from %APPDATA%\MedalMod\plugins, prepended to this script by the main process:
     * file name, whether the main process runs this version (its patches and native code), and the file as a function
     */
    var __medalModUserPlugins: UserPluginEntry[] | undefined;
    /** Called by the main process (through the preload) with the whole plugins folder whenever it changes */
    var __medalModUpdateUserPlugins: ((entries: UserPluginEntry[]) => void) | undefined;
}

type UserPluginEntry = [file: string, inMain: boolean, body: (definePlugin: (p: Plugin) => void) => void];

const settings = MedalModNative.getSettings();

/** Gets a plugin ready to run in this window */
function prepare(p: Plugin) {
    // native code lives in the main process; here each native function becomes an IPC call to it
    if (p.native) {
        p.native = Object.fromEntries(Object.keys(p.native)
            .filter(fn => fn !== "start")
            .map(fn => [fn, (...args: unknown[]) => MedalModNative.callNative(p.name, fn, args)]));
    }
    // `this.settings`: option values with defaults filled in
    p.settings = optionsProxy(p, () => settings, () => void MedalModNative.setSettings(settings));
}

/** Each drop-in file, the plugin it defines and its code (to tell whether a later version changed) */
const userFiles = new Map<string, { plugin: Plugin; source: string; }>();

/** Runs one drop-in file; null if it doesn't define a usable plugin */
function loadUserPlugin([file, inMain, body]: UserPluginEntry, taken: (name: string) => boolean): Plugin | null {
    const p = runUserPlugin(file, body);
    if (!p) return null;
    if (taken(p.name)) {
        console.error(`[MedalMod] ${file} defines ${p.name}, but a plugin with that name is already loaded; skipping it`);
        return null;
    }
    p.inMain = inMain;
    prepare(p);
    userFiles.set(file, { plugin: p, source: String(body) });
    return p;
}

for (const p of builtinPlugins) prepare(p);
const plugins = [...builtinPlugins];
for (const entry of globalThis.__medalModUserPlugins ?? []) {
    const p = loadUserPlugin(entry, name => plugins.some(q => q.name === name));
    if (p) plugins.push(p);
}

// unsubscribe functions for each running plugin's `events`
const subscriptions = new Map<Plugin, (() => void)[]>();
/** Plugins whose start() has run and stop() hasn't */
const running = new Set<Plugin>();

function startPlugin(p: Plugin) {
    if (running.has(p)) return;
    // its patches or native code aren't loaded yet; half a plugin could misbehave
    if (waitingForRestart(p)) return;
    running.add(p);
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
    if (!running.delete(p)) return;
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
    onPluginsChanged(cb) {
        pluginListeners.add(cb);
        return () => { pluginListeners.delete(cb); };
    },
};

const pluginListeners = new Set<() => void>();

/**
 * The plugins folder changed: unloads plugins whose file was removed or changed, and loads new and changed ones,
 * starting those that are turned on. Patches and native code of new versions wait for a restart.
 */
globalThis.__medalModUpdateUserPlugins = entries => {
    const files = new Set(entries.map(([file]) => file));
    const changed = entries.filter(([file, , body]) => userFiles.get(file)?.source !== String(body));
    for (const [file, { plugin }] of [...userFiles]) {
        if (files.has(file) && !changed.some(([f]) => f === file)) continue;
        stopPlugin(plugin);
        delete MedalMod.plugins[plugin.name];
        userFiles.delete(file);
        console.log(`[MedalMod] Unloaded ${plugin.name} (${file})`);
    }
    for (const entry of changed) {
        const p = loadUserPlugin(entry, name => name in MedalMod.plugins);
        if (!p) continue;
        MedalMod.plugins[p.name] = p;
        if (isEnabled(p, settings)) startPlugin(p);
        console.log(`[MedalMod] Loaded ${p.name} (${entry[0]})${waitingForRestart(p) ? ", restart Medal to finish" : ""}`);
    }
    // files whose code didn't change can still have become (or stopped being) the version the main process runs
    for (const [file, inMain] of entries) {
        const loaded = userFiles.get(file);
        if (loaded) loaded.plugin.inMain = inMain;
    }
    for (const cb of pluginListeners) {
        try {
            cb();
        } catch (e) {
            console.error("[MedalMod] Plugin list listener failed", e);
        }
    }
};

for (const p of plugins) if (isEnabled(p, settings)) startPlugin(p);

console.log(`[MedalMod] Renderer ready, ${plugins.filter(p => isEnabled(p, settings)).length} plugins enabled`);
