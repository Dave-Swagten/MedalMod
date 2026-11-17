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
    /** Loaded from %APPDATA%\MedalMod\plugins rather than built in */
    userPlugin?: boolean;
    [key: string]: any;
}

export interface Settings {
    plugins: Record<string, { enabled: boolean; }>;
    /** File names in %APPDATA%\MedalMod\themes */
    enabledThemes: string[];
}

export const DEFAULT_SETTINGS: Settings = { plugins: {}, enabledThemes: [] };

export default function definePlugin<P extends Plugin>(plugin: P & ThisType<P>) {
    return plugin;
}

export function isEnabled(plugin: Plugin, settings: Settings) {
    return plugin.required || (settings.plugins[plugin.name]?.enabled ?? plugin.enabledByDefault ?? false);
}

/**
 * Runs a drop-in plugin file, which calls `definePlugin({...})` once.
 * `body` is the file wrapped as `function (definePlugin) { <file> }`.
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
