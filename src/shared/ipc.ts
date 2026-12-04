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
    GET_PATCH_FAILURES: "MedalMod:getPatchFailures",
    CALL_NATIVE: "MedalMod:callNative",
    RELAUNCH: "MedalMod:relaunch",
    GET_INFO: "MedalMod:getInfo",
} as const;

export type Folder = "plugins" | "themes" | "data";
