// MedalMod's pages, settings and plugins in Medal's "Search Settings" box. Medal builds its search from a list of
// entries; the Settings plugin adds these to it. Picking one opens the page and scrolls to the element whose id is
// the entry's anchorId, the same as Medal's own results.
import { BUILTIN_THEMES } from "../../shared/builtinThemes.ts";

interface Page { path: string; label: string; keywords: string[]; }
interface Row { page: Page; anchorId: string; label: string; description?: string; keywords?: string[]; }

const OVERVIEW: Page = { path: "/settings/medalmod", label: "Overview", keywords: ["MedalMod", "version", "restart"] };
const PLUGINS: Page = { path: "/settings/medalmod-plugins", label: "Plugins", keywords: ["MedalMod", "plugin", "mods", "plugin store", "browse plugins", "install plugins"] };
const THEMES: Page = { path: "/settings/medalmod-themes", label: "Themes", keywords: ["MedalMod", "theme", "colours", "colors"] };
const QUICK_CSS: Page = { path: "/settings/medalmod-css", label: "QuickCSS", keywords: ["MedalMod", "CSS", "custom CSS", "style"] };

const pageEntry = (p: Page) => ({
    id: `${p.path}#page`,
    path: p.path,
    anchorId: null,
    kind: "page",
    parentLabels: ["MedalMod"],
    displayLabel: p.label,
    searchableLabel: [p.label, ...p.keywords],
    searchableDescription: [],
});

const rowEntry = (r: Row) => ({
    id: `${r.page.path}#${r.anchorId}`,
    path: r.page.path,
    anchorId: r.anchorId,
    kind: "row",
    parentLabels: ["MedalMod", r.page.label],
    displayLabel: r.label,
    searchableLabel: [r.label, ...r.keywords ?? []],
    searchableDescription: r.description ? [r.description] : [],
});

/** Every entry, built when Medal asks so that plugins added since show up */
export function searchEntries() {
    const windows = /Win/.test(navigator.platform);
    const rows: Row[] = [
        { page: OVERVIEW, anchorId: "medalmod-start-page", label: "Start Medal on", description: "The page Medal opens on when it starts", keywords: ["start page", "startup", "open on", "launch"] },
        // on Linux the medaltv-linux launcher updates MedalMod, so these rows only exist on Windows
        ...windows ? [
            { page: OVERVIEW, anchorId: "medalmod-auto-update", label: "Update MedalMod automatically", keywords: ["auto update", "updates"] },
            { page: OVERVIEW, anchorId: "medalmod-update-status", label: "MedalMod updates", description: "Check for new versions of MedalMod", keywords: ["update", "version", "check for updates"] },
        ] : [],
        { page: OVERVIEW, anchorId: "medalmod-whats-new", label: "What's new", description: windows ? "MedalMod's release notes" : "MedalMod's and Medaltv-Linux's release notes", keywords: ["changelog", "release notes", ...windows ? [] : ["Medaltv-Linux", "medal-linux"]] },
        { page: OVERVIEW, anchorId: "medalmod-share-logs", label: "Share logs", description: "One file with what helpers need, without your personal data", keywords: ["logs", "log file", "help", "support", "Discord", "not working", "bug", "crash", "debug"] },
        { page: OVERVIEW, anchorId: "medalmod-your-files", label: "MedalMod folders", description: "Open the plugins, themes and data folders", keywords: ["folder", "plugins folder", "themes folder", "data folder"] },
        { page: OVERVIEW, anchorId: "medalmod-help", label: "MedalMod help", description: "Documentation, Discord, GitHub and bug reports", keywords: ["docs", "documentation", "Discord", "GitHub", "report a bug"] },
        ...Object.values(MedalMod.plugins).filter(p => !p.required).map(p => ({
            page: PLUGINS,
            anchorId: `medalmod-plugin-${p.name}`,
            label: p.name,
            description: p.description,
            keywords: ["plugin"],
        })),
        { page: THEMES, anchorId: "medalmod-theme-colours", label: "Theme colours", description: "Medal's own look or a built-in theme", keywords: ["theme", "dark", "light", ...BUILTIN_THEMES.map(t => t.name)] },
        { page: THEMES, anchorId: "medalmod-theme-accent", label: "Accent colour", description: "Takes the place of Medal's green", keywords: ["accent", "accent color", "colour"] },
        { page: THEMES, anchorId: "medalmod-your-themes", label: "Your themes", description: "Your own .css themes", keywords: ["custom theme", "css"] },
    ];
    return [...[OVERVIEW, PLUGINS, THEMES, QUICK_CSS].map(pageEntry), ...rows.map(rowEntry)];
}
