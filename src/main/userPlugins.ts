import { readdirSync, readFileSync } from "fs";
import { join } from "path";

import { runUserPlugin } from "../shared/definePlugin.ts";
import { PLUGINS_DIR } from "./paths.ts";

/** Drop-in plugins that at least compile; a syntax error in one must not take down the renderer script */
export const userPluginSources = readdirSync(PLUGINS_DIR)
    .filter(f => f.endsWith(".js"))
    .flatMap(file => {
        const code = readFileSync(join(PLUGINS_DIR, file), "utf8");
        try {
            new Function("definePlugin", code);
            return [{ file, code }];
        } catch (e) {
            console.error(`[MedalMod] Skipping user plugin ${file}:`, e);
            return [];
        }
    });

/** The same plugins evaluated in the main process, where only their patches are used */
export const userPlugins = userPluginSources.flatMap(({ file, code }) =>
    runUserPlugin(file, new Function("definePlugin", code) as any) ?? []
);

/** Script prepended to renderer.js so the renderer can run the same files */
export const userPluginsPrelude = `var __medalModUserPlugins=[${userPluginSources
    .map(({ file, code }) => `[${JSON.stringify(file)},function(definePlugin){\n${code}\n}]`)
    .join(",")}];\n`;
