// Access to Medal's own modules that survives Medal updates: export letters change with every build, so exports are
// picked by a snippet of their code (like Vencord's findByCode). Chunks can be merged into Medal's main file.

const chunks = new Map<string, Promise<Record<string, unknown>>>();

/**
 * Loads one of Medal's chunks; same URL as Medal uses, so it is the same module instance.
 * A chunk Medal no longer has gives Medal's main file, where Medal 2652 merged most shared code.
 */
export function loadChunk(name: string) {
    return loadChunkOf(name);
}

/** The first of these chunks that Medal has (it merges and renames chunks between updates), or else its main file */
export function loadChunkOf(...names: string[]): Promise<Record<string, unknown>> {
    const key = names.join();
    if (!chunks.has(key)) chunks.set(key, (async () => {
        for (const name of names) {
            try { return await import(new URL(`chunks/renderer-${name}.js`, location.href).href); } catch {}
        }
        return import(new URL("renderer.min.js", location.href).href);
    })());
    return chunks.get(key)!;
}

/**
 * A function's code, or "" for anything else. Medal's main file also exports a proxy that String() throws on, and that
 * Function.prototype.toString, which Medal's Sentry wraps, gives an object for.
 */
export function codeOf(v: unknown): string {
    const code: unknown = typeof v === "function" ? Function.prototype.toString.call(v) : "";
    return typeof code === "string" ? code : "";
}

export function findExport(mod: Record<string, unknown>, ...snippets: string[]): any {
    const found = Object.values(mod).find(v => typeof v === "function" && snippets.every(s => codeOf(v).includes(s)));
    if (!found) throw new Error(`[MedalMod] No export matching ${JSON.stringify(snippets)}; Medal probably changed this component`);
    return found;
}

/**
 * Medal's app-wide helpers object: its Redux `store`, `navigate(path)`, `getLdFlag(name, fallback)`,
 * `getUserId()` and more. Medal loads it at startup.
 */
export async function getMedal(): Promise<any> {
    const found = Object.values(await loadChunk("desktop-integration")).find((v: any) =>
        typeof v?.store?.getState === "function" && typeof v.navigate === "function");
    if (!found) throw new Error("[MedalMod] Medal's desktop integration object was not found; Medal probably changed it");
    return found;
}

let settingsUI: ReturnType<typeof loadSettingsUI> | undefined;

async function loadSettingsUI() {
    const [config, row, header, toggle, button, icon, confirm, badge, search, tabs, empty, newButton, dialog, select] = await Promise.all(
        ["SettingConfig", "SettingRow", "SettingHeader", "SettingsSwitch", "MedalButton", "icon-assets-provider", "ConfirmationDialog",
            "badge", "SearchInput", "getCssDimensions", "EmptyState", "Button", "DialogRootContext", "usePreviousValue"].map(loadChunk)
    );
    // memo() components are objects, not functions
    const memo = (mod: Record<string, unknown>, snippet: string): any => {
        const found = Object.values(mod).find((v: any) => v?.$$typeof && codeOf(v.type?.render ?? v.type).includes(snippet));
        if (!found) throw new Error(`[MedalMod] No export matching ${JSON.stringify(snippet)}; Medal probably changed this component`);
        return found;
    };
    return {
        Page: findExport(config, "max-w-5xl"),
        Section: findExport(config, "bg-second-layer"),
        SectionTitle: findExport(config, "text-base font-bold"),
        RowTitle: findExport(config, "text-sm font-medium text-foreground-0"),
        RowDescription: findExport(config, "font-normal text-foreground-300"),
        RowHandler: findExport(config, "shrink-0 self-center"),
        Row: findExport(row, "handler"),
        Header: findExport(header, "text-xl font-bold"),
        Switch: findExport(toggle, "onCheckedChange", "h-5 w-9.5"),
        Button: findExport(button, '"button"', "isDisabledExperimentStyleActive"),
        Icon: findExport(icon, "data-shape", "basePath"),
        /** Medal's "Are you sure?" modal: headerLabel, subHeaderLabel, confirmLabel, cancelLabel, onConfirm, onClose, children */
        ConfirmDialog: findExport(confirm, "confirmation-confirm-button"),
        /** A small label: variant brand, primary, secondary, danger, success, warning, info, outline or ghost */
        Badge: findExport(badge, 'slot:"badge"'),
        /** Medal's search box: input (the text), onChange(event), placeholder, size "medium" or "large" */
        SearchInput: memo(search, "search-placeholder"),
        /** Tabs (value, onValueChange, variant "pill" or "underline") > TabsList > TabsTrigger (value) */
        Tabs: findExport(tabs, '"data-slot":"tabs"'),
        TabsList: findExport(tabs, '"tabs-list"'),
        TabsTrigger: findExport(tabs, '"tabs-trigger"'),
        /** An icon, header and subtext for empty lists; compact for small spaces */
        EmptyState: findExport(empty, "subtext", "flex grow items-center justify-center py-2"),
        /** Medal's newer button: variant brand, primary, secondary or ghost; size xs, sm, md, lg, xl or 2xl */
        Btn: findExport(newButton, "handleTrackEvent"),
        /** Dialog (open, onOpenChange) > DialogContent > DialogTitle, DialogDescription, DialogFooter */
        Dialog: findExport(dialog, '"data-slot":"dialog"'),
        DialogContent: findExport(dialog, '"data-slot":"dialog-content"'),
        DialogTitle: findExport(dialog, '"data-slot":"dialog-title"'),
        DialogDescription: findExport(dialog, '"data-slot":"dialog-description"'),
        DialogFooter: findExport(dialog, '"data-slot":"dialog-footer"'),
        /**
         * Medal's dropdown: Select (items [{value, label}], value, onValueChange) > SelectTrigger > SelectValue, and
         * SelectContent > SelectGroup > SelectLabel, SelectItem (value)
         */
        Select: findExport(select, '"data-slot":"select",'),
        SelectTrigger: findExport(select, '"select-trigger"'),
        SelectValue: findExport(select, '"select-value"'),
        SelectContent: findExport(select, '"select-content"'),
        SelectGroup: findExport(select, '"select-group"'),
        SelectLabel: findExport(select, '"select-label"'),
        SelectItem: findExport(select, '"select-item"'),
    };
}

/** Medal's settings page building blocks: header, section cards, rows, switches, buttons, icons */
export const getSettingsUI = () => settingsUI ??= loadSettingsUI();
export type SettingsUI = Awaited<ReturnType<typeof loadSettingsUI>>;
