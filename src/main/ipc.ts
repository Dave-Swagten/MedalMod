import { app, BrowserWindow, dialog, ipcMain, type OpenDialogOptions, shell } from "electron";
import { readdirSync, readFileSync, watch, writeFileSync } from "fs";
import { basename, join } from "path";

import { BUILTIN_THEMES, builtinThemeCss, isBuiltinTheme } from "../shared/builtinThemes.ts";
import type { Settings } from "../shared/definePlugin.ts";
import { type Folder, IPC, type ReleaseProject } from "../shared/ipc.ts";
import { patchFailures } from "./filePatcher.ts";
import { createReport, showReport } from "./logReport.ts";
import { medaltvLinuxVersion, relaunch } from "./relaunch.ts";
import { DATA_DIR, PLUGINS_DIR, QUICK_CSS_FILE, readSettings, SETTINGS_FILE, THEMES_DIR } from "./paths.ts";
import * as store from "./store.ts";
import { checkForUpdates, getReleases, getUpdateState } from "./updater.ts";
import { userPluginsPrelude, userPluginsUpdate } from "./userPlugins.ts";

const sendAll = (channel: string, ...args: unknown[]) => {
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(channel, ...args);
};

ipcMain.on(IPC.GET_SETTINGS, e => { e.returnValue = readSettings(); });
ipcMain.handle(IPC.SET_SETTINGS, (_, s: Settings) => writeFileSync(SETTINGS_FILE, JSON.stringify(s, null, 4)));

ipcMain.on(IPC.GET_RENDERER_JS, e => {
    e.returnValue = userPluginsPrelude() + readFileSync(join(__dirname, "renderer.js"), "utf8");
});

ipcMain.handle(IPC.GET_QUICK_CSS, () => readFileSync(QUICK_CSS_FILE, "utf8"));
ipcMain.handle(IPC.SET_QUICK_CSS, (_, css: string) => writeFileSync(QUICK_CSS_FILE, css));
ipcMain.handle(IPC.OPEN_QUICK_CSS, () => shell.openPath(QUICK_CSS_FILE));
watch(QUICK_CSS_FILE, () => sendAll(IPC.QUICK_CSS_CHANGED, readFileSync(QUICK_CSS_FILE, "utf8")));

// the built-in themes first, then the files in the themes folder
ipcMain.handle(IPC.LIST_THEMES, () => [...BUILTIN_THEMES.map(t => t.id), ...readdirSync(THEMES_DIR).filter(f => f.endsWith(".css"))]);
ipcMain.handle(IPC.GET_THEME, (_, file: string) => isBuiltinTheme(file)
    ? builtinThemeCss(file, readSettings().themeAccent)
    // basename() keeps the renderer from reading anything outside the themes folder
    : readFileSync(join(THEMES_DIR, basename(file)), "utf8"));
watch(THEMES_DIR, () => sendAll(IPC.THEMES_CHANGED));

// plugins added, changed or removed in the plugins folder (by hand or by the store) load in the window right away;
// a save often fires several events, so wait for them to settle
let pluginsChanged: ReturnType<typeof setTimeout> | undefined;
watch(PLUGINS_DIR, (_, file) => {
    if (file && !String(file).endsWith(".js")) return;
    clearTimeout(pluginsChanged);
    pluginsChanged = setTimeout(() => sendAll(IPC.USER_PLUGINS_CHANGED, userPluginsUpdate()), 300);
});

const FOLDERS: Record<Folder, string> = { plugins: PLUGINS_DIR, themes: THEMES_DIR, data: DATA_DIR };
ipcMain.handle(IPC.OPEN_FOLDER, (_, folder: Folder) => FOLDERS[folder] && shell.openPath(FOLDERS[folder]));

ipcMain.handle(IPC.PICK_FOLDER, async (e, title: string, current?: string) => {
    const options: OpenDialogOptions = { title, defaultPath: current || undefined, properties: ["openDirectory", "createDirectory"] };
    const window = BrowserWindow.fromWebContents(e.sender);
    const { canceled, filePaths } = await (window ? dialog.showOpenDialog(window, options) : dialog.showOpenDialog(options));
    return canceled ? null : filePaths[0] ?? null;
});

ipcMain.handle(IPC.GET_PATCH_FAILURES, () => patchFailures);
ipcMain.handle(IPC.RELAUNCH, () => relaunch());
ipcMain.handle(IPC.CREATE_LOGS, () => createReport());
ipcMain.handle(IPC.SHOW_LOGS, () => showReport());
ipcMain.handle(IPC.GET_INFO, () => ({ medalVersion: app.getVersion(), platform: process.platform, medaltvLinuxVersion: medaltvLinuxVersion() }));
ipcMain.handle(IPC.GET_UPDATE_STATE, () => getUpdateState());
ipcMain.handle(IPC.GET_RELEASES, (_, project?: ReleaseProject) => getReleases(project === "medaltv-linux" ? project : "medalmod"));
ipcMain.handle(IPC.CHECK_UPDATES, (_, download?: boolean) => checkForUpdates(download || undefined));

// the plugin store; installs go into the plugins folder and load on the next start
ipcMain.handle(IPC.STORE_INDEX, (_, fresh?: boolean) => store.getIndex(!!fresh));
ipcMain.handle(IPC.STORE_INSTALLED, () => store.installed());
ipcMain.handle(IPC.STORE_INSTALL, (_, name: string) => store.install(String(name)));
ipcMain.handle(IPC.STORE_UNINSTALL, (_, name: string) => store.uninstall(String(name)));
