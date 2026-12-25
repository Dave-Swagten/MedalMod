export const IPC = {
    GET_SETTINGS: "MedalMod:getSettings",
    SET_SETTINGS: "MedalMod:setSettings",
    GET_RENDERER_JS: "MedalMod:getRendererJs",
    GET_QUICK_CSS: "MedalMod:getQuickCss",
    SET_QUICK_CSS: "MedalMod:setQuickCss",
    OPEN_QUICK_CSS: "MedalMod:openQuickCss",
    QUICK_CSS_CHANGED: "MedalMod:quickCssChanged",
    LIST_THEMES: "MedalMod:listThemes",
    GET_THEME: "MedalMod:getTheme",
    THEMES_CHANGED: "MedalMod:themesChanged",
    OPEN_FOLDER: "MedalMod:openFolder",
    PICK_FOLDER: "MedalMod:pickFolder",
    GET_PATCH_FAILURES: "MedalMod:getPatchFailures",
    CALL_NATIVE: "MedalMod:callNative",
    RELAUNCH: "MedalMod:relaunch",
    CREATE_LOGS: "MedalMod:createLogs",
    SHOW_LOGS: "MedalMod:showLogs",
    GET_INFO: "MedalMod:getInfo",
    GET_UPDATE_STATE: "MedalMod:getUpdateState",
    CHECK_UPDATES: "MedalMod:checkUpdates",
    UPDATE_STATE_CHANGED: "MedalMod:updateStateChanged",
    OPEN_OVERVIEW: "MedalMod:openOverview",
    GET_RELEASES: "MedalMod:getReleases",
    STORE_INDEX: "MedalMod:storeIndex",
    STORE_INSTALLED: "MedalMod:storeInstalled",
    STORE_INSTALL: "MedalMod:storeInstall",
    STORE_UNINSTALL: "MedalMod:storeUninstall",
    USER_PLUGINS_CHANGED: "MedalMod:userPluginsChanged",
} as const;

/** Where MedalMod's own updater is (Windows only; on Linux, medaltv-linux updates MedalMod) */
export type UpdateState =
    | { status: "idle"; }
    | { status: "unsupported"; reason: string; }
    | { status: "checking"; }
    | { status: "latest"; checkedAt: number; }
    /** a newer release exists; automatic updates are off */
    | { status: "available"; version: string; }
    | { status: "downloading"; version: string; }
    /** downloaded and in place; a restart starts it */
    | { status: "ready"; version: string; }
    | { status: "error"; error: string; };

/** Whose releases the changelog shows: MedalMod's, or on Linux also medaltv-linux's, which installs Medal there */
export type ReleaseProject = "medalmod" | "medaltv-linux";

/** A MedalMod or medaltv-linux release on GitHub, for the changelog */
export interface ReleaseNotes { version: string; name: string; date: string; body: string; url: string; }

export type Folder = "plugins" | "themes" | "data";
