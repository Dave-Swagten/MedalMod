import { contextBridge, ipcRenderer, webFrame } from "electron";

import type { Settings } from "./shared/definePlugin.ts";
import { type Folder, IPC, type ReleaseNotes, type ReleaseProject, type UpdateState } from "./shared/ipc.ts";
import type { InstalledInfo, StoreIndex } from "./shared/store.ts";

const on = (channel: string, cb: (...args: any[]) => void) => { ipcRenderer.on(channel, (_, ...args) => cb(...args)); };

const MedalModNative = {
    getSettings: (): Settings => ipcRenderer.sendSync(IPC.GET_SETTINGS),
    setSettings: (s: Settings) => ipcRenderer.invoke(IPC.SET_SETTINGS, s),
    getQuickCss: (): Promise<string> => ipcRenderer.invoke(IPC.GET_QUICK_CSS),
    setQuickCss: (css: string) => ipcRenderer.invoke(IPC.SET_QUICK_CSS, css),
    openQuickCss: () => ipcRenderer.invoke(IPC.OPEN_QUICK_CSS),
    onQuickCssChange: (cb: (css: string) => void) => on(IPC.QUICK_CSS_CHANGED, cb),
    listThemes: (): Promise<string[]> => ipcRenderer.invoke(IPC.LIST_THEMES),
    getTheme: (file: string): Promise<string> => ipcRenderer.invoke(IPC.GET_THEME, file),
    onThemesChange: (cb: () => void) => on(IPC.THEMES_CHANGED, cb),
    openFolder: (folder: Folder) => ipcRenderer.invoke(IPC.OPEN_FOLDER, folder),
    /** Asks for a folder in the system's own dialog, opened at `current`; null when it's cancelled */
    pickFolder: (title: string, current?: string): Promise<string | null> => ipcRenderer.invoke(IPC.PICK_FOLDER, title, current),
    getPatchFailures: (): Promise<Record<string, string[]>> => ipcRenderer.invoke(IPC.GET_PATCH_FAILURES),
    callNative: (plugin: string, fn: string, args: unknown[]): Promise<any> => ipcRenderer.invoke(IPC.CALL_NATIVE, plugin, fn, args),
    relaunch: () => ipcRenderer.invoke(IPC.RELAUNCH),
    /** Share logs: makes the file's text */
    createLogs: (): Promise<string> => ipcRenderer.invoke(IPC.CREATE_LOGS),
    /** Saves the text createLogs made last in Downloads and shows it there; resolves with the file's name */
    showLogs: (): Promise<string> => ipcRenderer.invoke(IPC.SHOW_LOGS),
    getInfo: (): Promise<{ medalVersion: string; platform: string; medaltvLinuxVersion: string | null; }> => ipcRenderer.invoke(IPC.GET_INFO),
    getUpdateState: (): Promise<UpdateState> => ipcRenderer.invoke(IPC.GET_UPDATE_STATE),
    /** Checks now; with download set, also downloads a new version even when automatic updates are off */
    checkForUpdates: (download?: boolean) => ipcRenderer.invoke(IPC.CHECK_UPDATES, download),
    onUpdateStateChange: (cb: (state: UpdateState) => void) => on(IPC.UPDATE_STATE_CHANGED, cb),
    /** MedalMod's (or medaltv-linux's) recent releases, newest first */
    getReleases: (project?: ReleaseProject): Promise<ReleaseNotes[]> => ipcRenderer.invoke(IPC.GET_RELEASES, project),
    onOpenOverview: (cb: () => void) => on(IPC.OPEN_OVERVIEW, cb),
    /** The plugin store's list; fresh skips the five-minute cache */
    getStoreIndex: (fresh?: boolean): Promise<StoreIndex> => ipcRenderer.invoke(IPC.STORE_INDEX, fresh),
    /** Plugins installed from the store, by name */
    getStoreInstalled: (): Promise<Record<string, InstalledInfo>> => ipcRenderer.invoke(IPC.STORE_INSTALLED),
    /** Downloads (or updates) a store plugin; resolves with the version installed. Loads after a restart. */
    installStorePlugin: (name: string): Promise<string> => ipcRenderer.invoke(IPC.STORE_INSTALL, name),
    uninstallStorePlugin: (name: string): Promise<void> => ipcRenderer.invoke(IPC.STORE_UNINSTALL, name),
};
export type MedalModNative = typeof MedalModNative;

contextBridge.exposeInMainWorld("MedalModNative", MedalModNative);
webFrame.executeJavaScript(ipcRenderer.sendSync(IPC.GET_RENDERER_JS));
// the plugins folder changed: the main process sends script that hands the window the new list
on(IPC.USER_PLUGINS_CHANGED, (script: string) => { webFrame.executeJavaScript(script); });

require(process.env.MEDALMOD_ORIG_PRELOAD!);
