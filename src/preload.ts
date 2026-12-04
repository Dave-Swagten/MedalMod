import { contextBridge, ipcRenderer, webFrame } from "electron";

import type { Settings } from "./shared/definePlugin.ts";
import { type Folder, IPC } from "./shared/ipc.ts";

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
    getPatchFailures: (): Promise<Record<string, string[]>> => ipcRenderer.invoke(IPC.GET_PATCH_FAILURES),
    callNative: (plugin: string, fn: string, args: unknown[]): Promise<any> => ipcRenderer.invoke(IPC.CALL_NATIVE, plugin, fn, args),
    relaunch: () => ipcRenderer.invoke(IPC.RELAUNCH),
    getInfo: (): Promise<{ medalVersion: string; platform: string; }> => ipcRenderer.invoke(IPC.GET_INFO),
};
export type MedalModNative = typeof MedalModNative;

contextBridge.exposeInMainWorld("MedalModNative", MedalModNative);
webFrame.executeJavaScript(ipcRenderer.sendSync(IPC.GET_RENDERER_JS));

require(process.env.MEDALMOD_ORIG_PRELOAD!);
