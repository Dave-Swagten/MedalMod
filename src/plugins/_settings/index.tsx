import { getSettingsUI } from "../../renderer/medal.ts";
import definePlugin from "../../shared/definePlugin.ts";
import { OverviewPage } from "./overview.tsx";
import { PluginsPage } from "./plugins.tsx";
import { QuickCssPage } from "./quickcss.tsx";
import { searchEntries } from "./search.ts";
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

/** MedalMod's logo (assets/logo.svg), drawn with Medal's jsx runtime: the sidebar renders before our UI kit loads */
function Logo(jsx: any) {
    const shapes: [string, Record<string, string | number>][] = [
        ["path", { d: "M20 4h10l6 16h-10z", fill: "#8bb52a" }],
        ["path", { d: "M44 4H34l-6 16h10z", fill: "#b8e63c" }],
        ["circle", { cx: 32, cy: 38, r: 21, fill: "#b8e63c" }],
        ["circle", { cx: 32, cy: 38, r: 15.5, fill: "#121212" }],
        ["rect", { x: 25.5, y: 29, width: 4, height: 9, rx: 1.5, fill: "#b8e63c" }],
        ["rect", { x: 34.5, y: 29, width: 4, height: 9, rx: 1.5, fill: "#b8e63c" }],
        ["path", { d: "M22.5 37h19v3a9.5 9.5 0 0 1-19 0z", fill: "#b8e63c" }],
        ["rect", { x: 30, y: 48, width: 4, height: 4.5, rx: 1, fill: "#b8e63c" }],
    ];
    return jsx.jsx("svg", {
        viewBox: "0 0 64 64",
        width: 16,
        height: 16,
        "aria-hidden": true,
        children: shapes.map(([tag, props], i) => jsx.jsx(tag, props, i)),
    });
}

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
            // captures Medal's jsx runtime, sidebar group, group header and nav link from the "Recording" group,
            // then puts our own group before it, at the top of the sidebar
            replacement: {
                match: /children:\[(?=\(0,(\i)\.jsxs\)\((\i),\{children:\[\(0,\i\.jsx\)\((\i),\{children:\(0,\i\.jsx\)\(\i,\{id:"recording".{0,300}?\(0,\i\.jsx\)\((\i),\{to:"\/settings\/)/,
                replace: "children:[$self.Sidebar($1,$2,$3,$4),",
            },
        },
        {
            // Settings opens on MedalMod's Overview instead of Capture Hotkeys:
            // "/settings" by itself (the profile menu) and the Settings button in the side bar
            find: 'to:"capture-hotkeys",replace:!0',
            replacement: [
                {
                    match: /(index:!0,element:\(0,\i\.jsx\)\(\i,\{to:)"capture-hotkeys"/,
                    replace: '$1"medalmod"',
                },
                {
                    match: /route:"\/settings\/capture-hotkeys",target:"settings"/,
                    replace: 'route:"/settings/medalmod",target:"settings"',
                },
            ],
        },
        {
            // the list Medal's "Search Settings" box searches: MedalMod's entries go in with Medal's own
            find: /storageSettingsV2:[\w$]+=!1\}=\{\}\)=>\[/,
            replacement: {
                match: /(storageSettingsV2:\i=!1\}=\{\}\)=>\[)/,
                replace: "$1...$self.searchEntries(),",
            },
        },
    ],
    start() {
        // clicking MedalMod's update notification opens the Overview page
        MedalModNative.onOpenOverview(() => go("/settings/medalmod"));
        applyStartPage().catch(e => console.error("[MedalMod] Couldn't open the start page", e));
    },
    async route(path: string) {
        try {
            if (!MedalMod.React) throw new Error("[MedalMod] Medal's React was not found");
            setUI(await getSettingsUI());
        } catch (e) {
            // Settings opens here, so a Medal update that breaks our pages must not look like Settings itself is broken
            console.error("[MedalMod] Couldn't load MedalMod's settings pages", e);
            return { Component: () => "MedalMod doesn't work with this version of Medal yet. The rest of Medal's settings still do." };
        }
        return { Component: PAGES.find(p => p[0] === path)![2] };
    },
    searchEntries() {
        try {
            return searchEntries();
        } catch (e) {
            // never break Medal's own search
            console.error("[MedalMod] Couldn't add MedalMod to settings search", e);
            return [];
        }
    },
    Sidebar(jsx: any, Group: any, Header: any, Link: any) {
        return jsx.jsxs(Group, {
            children: [
                jsx.jsx(Header, {
                    children: jsx.jsxs("span", { className: "inline-flex items-center gap-1.5", children: [Logo(jsx), "MedalMod"] }),
                }),
                ...PAGES.map(([path, label]) => jsx.jsx(Link, { to: `/settings/${path}`, children: label })),
            ],
        });
    },
});
