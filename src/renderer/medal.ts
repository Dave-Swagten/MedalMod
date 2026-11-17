// Access to Medal's own modules that survives Medal updates: chunk file names are stable,
// export letters are not, so exports are picked by a snippet of their code (like Vencord's findByCode).

const chunks = new Map<string, Promise<Record<string, unknown>>>();

/** Loads one of Medal's chunks; same URL as Medal uses, so it is the same module instance */
export function loadChunk(name: string) {
    if (!chunks.has(name)) chunks.set(name, import(new URL(`chunks/renderer-${name}.js`, location.href).href));
    return chunks.get(name)!;
}

export function findExport(mod: Record<string, unknown>, ...snippets: string[]): any {
    const found = Object.values(mod).find(v => typeof v === "function" && snippets.every(s => String(v).includes(s)));
    if (!found) throw new Error(`[MedalMod] No export matching ${JSON.stringify(snippets)}; Medal probably changed this component`);
    return found;
}

/**
 * Medal's app-wide helpers object: its Redux `store`, `navigate(path)`, `getLdFlag(name, fallback)`,
 * `getUserId()` and more. Lives in the desktop-integration chunk, which Medal loads at startup.
 */
export async function getMedal(): Promise<any> {
    const found = Object.values(await loadChunk("desktop-integration")).find((v: any) => v?.store && v?.navigate);
    if (!found) throw new Error("[MedalMod] Medal's desktop integration object was not found; Medal probably changed it");
    return found;
}

let settingsUI: ReturnType<typeof loadSettingsUI> | undefined;

async function loadSettingsUI() {
    const [config, row, header, toggle, button, icon, confirm] = await Promise.all(
        ["SettingConfig", "SettingRow", "SettingHeader", "SettingsSwitch", "MedalButton", "icon-assets-provider", "ConfirmationDialog"].map(loadChunk)
    );
    return {
        Page: findExport(config, "max-w-5xl"),
        Section: findExport(config, "bg-second-layer"),
        SectionTitle: findExport(config, "text-base font-bold"),
        RowTitle: findExport(config, "text-sm font-medium text-foreground-0"),
        RowDescription: findExport(config, "font-normal text-foreground-300"),
        RowHandler: findExport(config, "shrink-0 self-center"),
        Row: findExport(row, "handler"),
        Header: findExport(header, "text-xl font-bold"),
        Switch: findExport(toggle, "onCheckedChange"),
        Button: findExport(button, '"button"'),
        Icon: findExport(icon, "data-shape"),
        /** Medal's "Are you sure?" modal: headerLabel, subHeaderLabel, confirmLabel, cancelLabel, onConfirm, onClose, children */
        ConfirmDialog: findExport(confirm, "confirmation-confirm-button"),
    };
}

/** Medal's settings page building blocks: header, section cards, rows, switches, buttons, icons */
export const getSettingsUI = () => settingsUI ??= loadSettingsUI();
export type SettingsUI = Awaited<ReturnType<typeof loadSettingsUI>>;
