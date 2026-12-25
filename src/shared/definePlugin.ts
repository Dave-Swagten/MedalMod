import type { Patch } from "./patches.ts";

export interface Plugin {
    name: string;
    description: string;
    /** Always on, cannot be disabled */
    required?: boolean;
    enabledByDefault?: boolean;
    /** Applied in the main process when Medal's JS is served; changing these needs a restart */
    patches?: Patch[];
    start?(): void;
    stop?(): void;
    /**
     * Code that runs in Medal's main process (Node.js), with full access to the PC.
     * `start` runs when Medal starts; every other function can be called from the window
     * as `this.native.name(...args)`, which returns a promise. Toggling needs a restart.
     */
    native?: NativeCode;
    /**
     * Settings the user can change on the Plugins page. Read them as `this.settings.key`
     * (in native code too); assigning `this.settings.key = value` saves it.
     */
    options?: Record<string, PluginOption>;
    /**
     * Medal events to listen to while the plugin is on, e.g. `contentChanged(change) {...}`.
     * Subscribed on start and removed on stop. See `MedalEvent` for the names.
     */
    events?: Partial<Record<MedalEvent, (payload: any) => void>>;
    /** Only offered on these systems (Node's process.platform names); elsewhere it doesn't exist at all */
    platforms?: ("win32" | "linux" | "darwin")[];
    /** Loaded from %APPDATA%\MedalMod\plugins rather than built in */
    userPlugin?: boolean;
    /**
     * User plugins: whether Medal's main process runs this version of the file. False for a file added or changed
     * since Medal started: its window code runs, but its patches and native code wait for a restart.
     */
    inMain?: boolean;
    [key: string]: any;
}

export interface NativeCode {
    start?(): void;
    [fn: string]: ((...args: any[]) => any) | undefined;
}

interface OptionBase<T> {
    /** Shown as the row title; defaults to the option's key */
    label?: string;
    description?: string;
    default: T;
    /** The option only takes effect after Medal restarts (e.g. it is used by patches or native start) */
    restartNeeded?: boolean;
    /** Called in the window after the user changes it */
    onChange?(value: T): void;
}

export type PluginOption =
    | ({ type: "boolean"; } & OptionBase<boolean>)
    | ({ type: "string"; placeholder?: string; } & OptionBase<string>)
    /**
     * A folder on the PC (its full path), picked in the system's own dialog. `placeholder` says what an empty value
     * means. `check` runs in the window before a folder is saved: return why it can't be used, or nothing if it can.
     */
    | ({ type: "folder"; placeholder?: string; check?(folder: string): string | undefined | Promise<string | undefined>; } & OptionBase<string>)
    | ({ type: "number"; min?: number; max?: number; step?: number; } & OptionBase<number>)
    | ({ type: "select"; choices: { label: string; value: string | number; }[]; } & OptionBase<string | number>);

/** Events Medal's main process broadcasts to its windows (MedalIPC.onEvent) */
export const MEDAL_EVENTS = [
    "authKeyChanged", "contentChanged", "contentCountsChanged", "surfaceError", "uploadProgress", "batchDownloadProgress",
    "kvChange", "diskFull", "runtimeStateChanged", "libraryCloudSyncStateChanged", "moveProgress", "transcodeProgress",
    "importProgress", "recorderAddonStateChanged", "recorderAddonDownloadProgress", "targetProcessSet",
    "recorderElevationRequested", "recorderReady", "recorderAdminGranted", "recorderFailure", "livestreamingChange",
    "gameStarted", "gameStopped", "voiceCommandDetected", "cafeAutoUploadShared", "hotkeyCaptureState", "hotkeyCaptured",
    "hotkeyCaptureCancelled",
] as const;
export type MedalEvent = typeof MEDAL_EVENTS[number];

export interface PluginSettings {
    enabled?: boolean;
    /** Values the user changed; options left at their default are not stored */
    options?: Record<string, unknown>;
}

export interface Settings {
    plugins: Record<string, PluginSettings>;
    /** File names in %APPDATA%\MedalMod\themes, and ids of built-in themes */
    enabledThemes: string[];
    /** Accent colour of the built-in Catppuccin themes, e.g. "mauve" */
    themeAccent?: string;
    /** Download and install new MedalMod releases by itself (Windows); on unless set to false */
    autoUpdate?: boolean;
    /** The page Medal opens on, e.g. "/library/favorites"; unset is Medal's own choice */
    startPage?: string;
}

export const DEFAULT_SETTINGS: Settings = { plugins: {}, enabledThemes: [] };

export default function definePlugin<P extends Plugin>(plugin: P & ThisType<P>) {
    return plugin;
}

export function isEnabled(plugin: Plugin, settings: Settings) {
    return plugin.required || (settings.plugins[plugin.name]?.enabled ?? plugin.enabledByDefault ?? false);
}

/** A view of the plugin's options: reads fall back to defaults, writes are stored and saved via `save` */
export function optionsProxy(plugin: Plugin, settings: () => Settings, save?: () => void): Record<string, any> {
    const stored = () => settings().plugins[plugin.name]?.options ?? {};
    return new Proxy({}, {
        get: (_, key: string) => key in stored() ? stored()[key] : plugin.options?.[key]?.default,
        set(_, key: string, value) {
            if (!save) throw new Error(`[MedalMod] ${plugin.name}: options can only be changed from Medal's window`);
            const all = settings().plugins;
            const entry = all[plugin.name] ??= {};
            (entry.options ??= {})[key] = value;
            save();
            return true;
        },
        has: (_, key: string) => !!plugin.options && key in plugin.options,
        ownKeys: () => Object.keys(plugin.options ?? {}),
        getOwnPropertyDescriptor: (_, key: string) => plugin.options && key in plugin.options
            ? { enumerable: true, configurable: true, value: key in stored() ? stored()[key] : plugin.options[key].default }
            : undefined,
    });
}

/** Patches and native code are set up when Medal starts, so turning those plugins on or off needs a restart */
export const needsRestart = (plugin: Plugin) => !!(plugin.patches?.length || plugin.native);

/** A user plugin added or changed since Medal started whose patches or native code only load with a restart */
export const waitingForRestart = (plugin: Plugin) => plugin.inMain === false && needsRestart(plugin);

/**
 * Runs a drop-in plugin file, which calls `definePlugin({...})` once.
 * `body` is the file wrapped as `function (definePlugin, require) { <file> }`; `require` only exists in the main process.
 */
export function runUserPlugin(file: string, body: (define: (p: Plugin) => void) => void): Plugin | undefined {
    let plugin: Plugin | undefined;
    try {
        body(p => { plugin = p; });
    } catch (e) {
        console.error(`[MedalMod] User plugin ${file} threw`, e);
        return;
    }
    if (!plugin?.name) {
        console.error(`[MedalMod] User plugin ${file} must call definePlugin({ name, description, ... })`);
        return;
    }
    plugin.userPlugin = true;
    return plugin;
}

/** The system MedalMod runs on, in the main process and in Medal's window alike */
export function currentPlatform(): string {
    if (typeof process !== "undefined" && process.platform) return process.platform;
    const p = typeof navigator !== "undefined" ? navigator.platform : "";
    return /^Win/.test(p) ? "win32" : /^Mac/.test(p) ? "darwin" : /Linux/.test(p) ? "linux" : p;
}

/** Whether a plugin is offered on this system */
export const availableHere = (plugin: Plugin, platform = currentPlatform()) =>
    !plugin.platforms || (plugin.platforms as string[]).includes(platform);
