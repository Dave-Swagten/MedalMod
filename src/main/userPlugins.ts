import { readdirSync, readFileSync } from "fs";
import { join } from "path";

import { runUserPlugin } from "../shared/definePlugin.ts";
import { PLUGINS_DIR } from "./paths.ts";

export interface UserPluginSource { file: string; code: string; }

/** Drop-in plugins that at least compile; a syntax error in one must not take down the renderer script */
export function readUserPluginSources(): UserPluginSource[] {
    let files: string[];
    try {
        files = readdirSync(PLUGINS_DIR).filter(f => f.endsWith(".js")).sort();
    } catch {
        return [];
    }
    return files.flatMap(file => {
        let code: string;
        try {
            code = readFileSync(join(PLUGINS_DIR, file), "utf8");
            new Function("definePlugin", "require", code);
        } catch (e) {
            console.error(`[MedalMod] Skipping user plugin ${file}:`, e);
            return [];
        }
        return [{ file, code }];
    });
}

const atStart = readUserPluginSources();
/** The code of each file as it was when Medal started: its patches and native code are the ones in effect */
const startCode = new Map(atStart.map(s => [s.file, s.code]));

/**
 * The same plugins evaluated in the main process, for their patches and native code.
 * Here they get Node's `require`, so `native` functions can use fs, child_process, electron, ...
 * Only read at start: patches and native code of plugins added or changed later apply after a restart.
 */
export const userPlugins = atStart.flatMap(({ file, code }) => {
    const body = new Function("definePlugin", "require", code);
    return runUserPlugin(file, define => body(define, require)) ?? [];
});

/**
 * The plugins folder as script for the window: `[file, inMain, function (definePlugin, require) {...}]` per file.
 * `inMain` says whether the main process runs this exact code, i.e. whether its patches and native code are live.
 */
function entries() {
    return readUserPluginSources()
        .map(({ file, code }) => `[${JSON.stringify(file)},${startCode.get(file) === code},function(definePlugin,require){\n${code}\n}]`)
        .join(",");
}

/** Script prepended to renderer.js so the renderer can run the same files (without `require`) */
export const userPluginsPrelude = () => `var __medalModUserPlugins=[${entries()}];\n`;

/** Script that hands the window the plugins folder as it is now, after a file was added, changed or removed */
export const userPluginsUpdate = () => `globalThis.__medalModUpdateUserPlugins?.([${entries()}]);`;
