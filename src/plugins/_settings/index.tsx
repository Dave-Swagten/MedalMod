import { getSettingsUI } from "../../renderer/medal.ts";
import definePlugin from "../../shared/definePlugin.ts";
import { OverviewPage } from "./overview.tsx";
import { PluginsPage } from "./plugins.tsx";
import { QuickCssPage } from "./quickcss.tsx";
import { applyStartPage } from "./startPage.ts";
import { ThemesPage } from "./themes.tsx";
import { go, setUI } from "./ui.tsx";

// path under /settings/, sidebar label, page
const PAGES = [
    ["medalmod", "Overview", OverviewPage],
    ["medalmod-plugins", "Plugins", PluginsPage],
    ["medalmod-themes", "Themes", ThemesPage],
    ["medalmod-css", "QuickCSS", QuickCssPage],
] as const;

export default definePlugin({
    name: "Settings",
    description: "Adds the MedalMod category to Medal's settings",
    required: true,
    patches: [
        {
            find: 'path:"advanced",lazy:',
            replacement: {
                match: /\{path:"advanced",lazy:/,
                // lazy routes load Medal's settings components before the page renders, like Medal's own pages
                replace: `${PAGES.map(([path]) => `{path:"${path}",lazy:()=>$self.route("${path}")},`).join("")}$&`,
            },
        },
        {
            find: 'to:"/settings/advanced"',
            // captures Medal's jsx runtime, sidebar group, group header and nav link from the "App Settings" group,
            // then adds our own group right after it
            replacement: {
                match: /\(0,(\i)\.jsxs\)\((\i),\{children:\[\(0,\i\.jsx\)\((\i),\{children:\(0,\i\.jsx\)\(\i,\{id:"app-settings".+?\(0,\i\.jsx\)\((\i),\{to:"\/settings\/advanced".+?\}\]\}\)\}\)\]\}\)/,
                replace: "$&,$self.Sidebar($1,$2,$3,$4)",
            },
        },
    ],
    start() {
        // clicking MedalMod's update notification opens the Overview page
        MedalModNative.onOpenOverview(() => go("/settings/medalmod"));
        applyStartPage().catch(e => console.error("[MedalMod] Couldn't open the start page", e));
    },
    async route(path: string) {
        setUI(await getSettingsUI());
        return { Component: PAGES.find(p => p[0] === path)![2] };
    },
    Sidebar(jsx: any, Group: any, Header: any, Link: any) {
        return jsx.jsxs(Group, {
            children: [
                jsx.jsx(Header, { children: "MedalMod" }),
                ...PAGES.map(([path, label]) => jsx.jsx(Link, { to: `/settings/${path}`, children: label })),
            ],
        });
    },
});
