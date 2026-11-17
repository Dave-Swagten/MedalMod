import { app } from "electron";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";

import { DEFAULT_SETTINGS, type Settings } from "../shared/definePlugin.ts";

export const DATA_DIR = join(app.getPath("appData"), "MedalMod");
export const PLUGINS_DIR = join(DATA_DIR, "plugins");
export const THEMES_DIR = join(DATA_DIR, "themes");
export const SETTINGS_FILE = join(DATA_DIR, "settings.json");
export const QUICK_CSS_FILE = join(DATA_DIR, "quickCss.css");
/** Copied here by the patcher so the update hook can always find it */
export const PATCHER_EXE = join(DATA_DIR, "MedalModPatcher.exe");

for (const dir of [PLUGINS_DIR, THEMES_DIR]) mkdirSync(dir, { recursive: true });
export function readSettings(): Settings {
    try {
        return { ...DEFAULT_SETTINGS, ...JSON.parse(readFileSync(SETTINGS_FILE, "utf8")) };
    } catch {
        return structuredClone(DEFAULT_SETTINGS);
    }
}

if (!existsSync(QUICK_CSS_FILE)) writeFileSync(QUICK_CSS_FILE, "/* MedalMod QuickCSS: saved changes apply live */\n");
