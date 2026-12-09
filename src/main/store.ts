// The plugin store's network side: reads the store's index.json and downloads plugins from it.
import { net } from "electron";

import { parseIndex, STORE_URL, type StoreIndex } from "../shared/store.ts";
import { DATA_DIR, PLUGINS_DIR } from "./paths.ts";
import { installedPlugins, installPlugin, uninstallPlugin } from "./storeFiles.ts";

/** The index is fetched again after this long, or when the user asks */
const CACHE_MS = 5 * 60 * 1000;
let cached: { at: number; index: StoreIndex; } | undefined;

async function get(url: string) {
    const res = await net.fetch(url, { cache: "no-cache", headers: { "User-Agent": "MedalMod-store" } });
    if (!res.ok) throw new Error(`The plugin store answered ${res.status}`);
    return res;
}

export async function getIndex(fresh = false): Promise<StoreIndex> {
    if (!fresh && cached && Date.now() - cached.at < CACHE_MS) return cached.index;
    try {
        const index = parseIndex(await (await get(new URL("index.json", STORE_URL).href)).json());
        cached = { at: Date.now(), index };
        return index;
    } catch (e) {
        if (cached && !fresh) return cached.index;
        throw e instanceof TypeError ? new Error("Couldn't reach the plugin store. Check your internet connection.") : e;
    }
}

/** Downloads the store's current version of a plugin into the plugins folder; it loads when Medal restarts */
export async function install(name: string) {
    // always the latest index: its checksum must match the file the store serves now
    const entry = (await getIndex(true)).plugins.find(p => p.name === name);
    if (!entry) throw new Error(`${name} isn't in the plugin store anymore`);
    const data = Buffer.from(await (await get(new URL(entry.file, STORE_URL).href)).arrayBuffer());
    installPlugin(PLUGINS_DIR, DATA_DIR, entry, data);
    return entry.version;
}

export const uninstall = (name: string) => uninstallPlugin(PLUGINS_DIR, DATA_DIR, name);
export const installed = () => installedPlugins(PLUGINS_DIR, DATA_DIR);
