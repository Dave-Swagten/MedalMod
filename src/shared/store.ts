// The plugin store: plugins published in github.com/Dave-Swagten/MedalMod-Plugins, listed in an index.json on
// GitHub Pages. MedalMod downloads them into the plugins folder, where they load like any drop-in plugin.

/** Where the store's index.json and plugin files are served */
export const STORE_URL = "https://dave-swagten.github.io/MedalMod-Plugins/";
export const STORE_REPO_URL = "https://github.com/Dave-Swagten/MedalMod-Plugins";

/** The index.json layout this MedalMod reads; a newer one is refused, so the user is told to update MedalMod */
export const STORE_SCHEMA = 1;

/** One plugin in index.json (written by the store's scripts/build.mjs) */
export interface StorePlugin {
    name: string;
    description: string;
    version: string;
    authors: { name: string; github: string; }[];
    tags: string[];
    /** null: every system */
    platforms: ("win32" | "linux" | "darwin")[] | null;
    minMedalMod: string | null;
    /** What's new in this version */
    changes: string | null;
    /** Its native functions; any means it runs code on the user's PC */
    native: string[];
    /** How many patches it makes to Medal's code */
    patches: number;
    options: number;
    enabledByDefault: boolean;
    /** plugin.js, relative to index.json */
    file: string;
    sha256: string;
    size: number;
    readme: string | null;
    screenshot: string | null;
    /** The plugin's folder on GitHub */
    source: string;
    /** ISO date */
    updated: string;
}

export interface StoreIndex { schema: number; generated: string; plugins: StorePlugin[]; }

/** What MedalMod installed from the store, kept in store.json next to settings.json */
export interface InstalledPlugin {
    version: string;
    sha256: string;
    /** File name in the plugins folder */
    file: string;
    installedAt: string;
}
export interface StoreState { plugins: Record<string, InstalledPlugin>; }

/** A store plugin as the Browse tab shows it */
export interface InstalledInfo extends InstalledPlugin {
    /** The file was edited (or replaced) since it was installed; updating would overwrite that */
    modified: boolean;
    /** The file is gone from the plugins folder */
    missing: boolean;
}

const NAME = /^[A-Z][A-Za-z0-9]{2,31}$/;
const VERSION = /^v?(\d+)\.(\d+)\.(\d+)$/;
const SHA256 = /^[0-9a-f]{64}$/;

export function parseVersion(v: string | null | undefined): [number, number, number] | null {
    const m = VERSION.exec(String(v ?? "").trim());
    return m ? [+m[1], +m[2], +m[3]] : null;
}

/** Whether `a` is a newer version than `b`; false when either isn't a version */
export function isNewerVersion(a: string, b: string) {
    const x = parseVersion(a), y = parseVersion(b);
    if (!x || !y) return false;
    for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
    return false;
}

/** The file a store plugin is saved as */
export const pluginFileName = (name: string) => {
    if (!NAME.test(name)) throw new Error(`"${name}" isn't a valid plugin name`);
    return `${name}.js`;
};

/**
 * index.json, checked: only well-formed entries are kept, and only ones whose file lives under the store
 * (a relative path without ".."), so the index can't point MedalMod at another site.
 */
export function parseIndex(json: unknown): StoreIndex {
    const index = json as Partial<StoreIndex> | null;
    if (!index || typeof index !== "object" || !Array.isArray(index.plugins)) throw new Error("The plugin store sent something MedalMod can't read");
    if (typeof index.schema !== "number" || index.schema > STORE_SCHEMA) {
        throw new Error("The plugin store needs a newer MedalMod. Update MedalMod to browse plugins.");
    }
    const plugins = index.plugins.filter((p): p is StorePlugin =>
        !!p && typeof p === "object"
        && typeof p.name === "string" && NAME.test(p.name)
        && typeof p.description === "string"
        && !!parseVersion(p.version)
        && typeof p.sha256 === "string" && SHA256.test(p.sha256)
        && p.file === `plugins/${p.name}/plugin.js`
        && Array.isArray(p.authors) && Array.isArray(p.tags) && Array.isArray(p.native)
        && (p.platforms === null || Array.isArray(p.platforms)));
    return { schema: index.schema, generated: String(index.generated ?? ""), plugins };
}

export type Compatibility =
    | { ok: true; }
    | { ok: false; reason: "platform"; message: string; }
    | { ok: false; reason: "medalmod"; message: string; };

const SYSTEM_NAMES: Record<string, string> = { win32: "Windows", linux: "Linux", darwin: "macOS" };

/** Whether this MedalMod on this system can run the plugin. A development build counts as new enough. */
export function compatibility(p: StorePlugin, platform: string, medalModVersion: string): Compatibility {
    if (p.platforms && !p.platforms.includes(platform as any)) {
        return { ok: false, reason: "platform", message: `Only for ${p.platforms.map(s => SYSTEM_NAMES[s] ?? s).join(" and ")}` };
    }
    if (p.minMedalMod && parseVersion(medalModVersion) && isNewerVersion(p.minMedalMod, medalModVersion)) {
        return { ok: false, reason: "medalmod", message: `Needs MedalMod ${p.minMedalMod} or newer` };
    }
    return { ok: true };
}

/** Whether the store has a newer version than the one installed */
export const hasUpdate = (p: StorePlugin, installed: InstalledPlugin | undefined) => !!installed && isNewerVersion(p.version, installed.version);
