// The Browse tab of the Plugins page: plugins from MedalMod's plugin store, to install, update and remove.
import { compatibility, hasUpdate, type InstalledInfo, STORE_REPO_URL, type StoreIndex, type StorePlugin } from "../../shared/store.ts";
import { Card, Dropdown, grid, Group, openExternal, UI } from "./ui.tsx";

/** "Error invoking remote method 'x': Error: message" as just the message */
const message = (e: unknown) => String(e instanceof Error ? e.message : e).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, "");

export interface StoreData {
    index: StoreIndex | null;
    installed: Record<string, InstalledInfo>;
    error: string | null;
    loading: boolean;
    refresh(fresh?: boolean): void;
}

/** The store's index and what's installed from it; loaded once per visit to the Plugins page */
export function useStore(): StoreData {
    const { useCallback, useEffect, useState } = MedalMod.React;
    const [index, setIndex] = useState(null as StoreIndex | null);
    const [installed, setInstalled] = useState({} as Record<string, InstalledInfo>);
    const [error, setError] = useState(null as string | null);
    const [loading, setLoading] = useState(true);
    const refresh = useCallback((fresh = false) => {
        setLoading(true);
        MedalModNative.getStoreInstalled().then(setInstalled, () => { });
        MedalModNative.getStoreIndex(fresh)
            .then(i => { setIndex(i); setError(null); }, e => setError(message(e)))
            .finally(() => setLoading(false));
    }, []);
    useEffect(() => refresh(), []);
    return { index, installed, error, loading, refresh };
}

/** How many installed store plugins have a newer version */
export const updateCount = (store: StoreData) =>
    store.index?.plugins.filter(p => hasUpdate(p, store.installed[p.name])).length ?? 0;

const SYSTEMS: Record<string, string> = { win32: "Windows", linux: "Linux", darwin: "macOS" };

function StoreCard({ plugin, installed, busy, onInstall, onUninstall, platform }: {
    plugin: StorePlugin;
    installed?: InstalledInfo;
    busy: boolean;
    platform: string;
    onInstall(): void;
    onUninstall(): void;
}) {
    const compat = compatibility(plugin, platform, MEDALMOD_VERSION);
    const update = hasUpdate(plugin, installed);
    const authors = plugin.authors.map(a => a.name).join(", ");

    let action;
    if (busy) action = <UI.Btn variant="secondary" size="sm" disabled>Working…</UI.Btn>;
    else if (!compat.ok && !installed) action = null;
    else if (!installed) action = <UI.Btn variant="brand" size="sm" onClick={onInstall}><UI.Icon shape="download" size={14} />Install</UI.Btn>;
    else action = (
        <div className="flex items-center gap-1">
            <UI.Btn variant="ghost" size="sm" onClick={onUninstall}>Remove</UI.Btn>
            {update && compat.ok && <UI.Btn variant="brand" size="sm" onClick={onInstall}>Update to {plugin.version}</UI.Btn>}
        </div>
    );

    return (
        <Card id={`medalmod-store-${plugin.name}`}>
            <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                    <span className="flex items-baseline gap-2">
                        <span className="truncate text-base font-semibold text-foreground-0">{plugin.name}</span>
                        <span className="shrink-0 text-xs text-foreground-500">v{installed && !update ? installed.version : plugin.version}</span>
                    </span>
                    <span className="truncate text-xs text-foreground-500">by {authors}</span>
                </div>
                <div className="shrink-0">{action}</div>
            </div>
            <span className="line-clamp-2 text-sm text-foreground-300">{plugin.description}</span>
            {update && plugin.changes && <span className="text-xs text-foreground-300"><b>New in {plugin.version}:</b> {plugin.changes}</span>}
            <div className="flex flex-wrap items-center gap-1">
                {installed && <UI.Badge variant={update ? "brand" : "success"}>{update ? "Update available" : "Installed"}</UI.Badge>}
                {installed?.modified && <UI.Badge variant="warning">Edited on this PC</UI.Badge>}
                {!compat.ok && <UI.Badge variant="outline">{compat.message}</UI.Badge>}
                {plugin.native.length > 0 && <UI.Badge variant="warning">Runs code on your PC</UI.Badge>}
                {plugin.patches > 0 && <UI.Badge variant="secondary">Changes Medal's code</UI.Badge>}
                {plugin.platforms && compat.ok && <UI.Badge variant="secondary">{plugin.platforms.map(p => SYSTEMS[p] ?? p).join(", ")}</UI.Badge>}
                {plugin.tags.map(t => <UI.Badge key={t} variant="secondary">{t}</UI.Badge>)}
                <span className="flex-1" />
                <UI.Btn variant="ghost" size="xs" onClick={() => openExternal(plugin.source)}>Source</UI.Btn>
            </div>
        </Card>
    );
}

type Pending = { kind: "native" | "overwrite"; plugin: StorePlugin; };

/** Plugins load and unload as soon as their file changes; patches and native code only with a restart */
const restartNeeded = (p: StorePlugin) => p.native.length > 0 || p.patches > 0;

export function BrowseTab({ store, platform, onChanged }: { store: StoreData; platform: string; onChanged(restart: boolean): void; }) {
    const { useState } = MedalMod.React;
    const [query, setQuery] = useState("");
    const [tag, setTag] = useState("all");
    const [busy, setBusy] = useState({} as Record<string, boolean>);
    const [failure, setFailure] = useState(null as string | null);
    const [pending, setPending] = useState(null as Pending | null);

    const run = async (p: StorePlugin, job: () => Promise<unknown>) => {
        const name = p.name;
        setBusy((b: Record<string, boolean>) => ({ ...b, [name]: true }));
        setFailure(null);
        try {
            await job();
            onChanged(restartNeeded(p));
        } catch (e) {
            setFailure(message(e));
        } finally {
            setBusy((b: Record<string, boolean>) => ({ ...b, [name]: false }));
            store.refresh();
        }
    };

    const install = (p: StorePlugin) => run(p, async () => {
        // a new plugin is turned on before its file arrives, so it starts the moment it loads;
        // an update keeps whatever the user chose
        const first = !store.installed[p.name];
        const entry = MedalMod.settings.plugins[p.name] ??= {};
        const was = entry.enabled;
        if (first) {
            entry.enabled = true;
            await MedalMod.saveSettings();
        }
        try {
            await MedalModNative.installStorePlugin(p.name);
        } catch (e) {
            if (first) {
                entry.enabled = was;
                await MedalMod.saveSettings();
            }
            throw e;
        }
    });
    /** Asks first when the plugin runs native code, or when updating would overwrite the user's edits */
    const requestInstall = (p: StorePlugin) => {
        const installed = store.installed[p.name];
        if (!installed && p.native.length) setPending({ kind: "native", plugin: p });
        else if (installed?.modified && !installed.missing) setPending({ kind: "overwrite", plugin: p });
        else install(p);
    };
    const uninstall = (p: StorePlugin) => run(p, () => MedalModNative.uninstallStorePlugin(p.name));

    if (!store.index) {
        return (
            <Card className="w-full">
                {store.error
                    ? <UI.EmptyState compact icon={<UI.Icon shape="search" />} header="Couldn't load the plugin store" subtext={store.error} className="py-6"
                        button={<UI.Btn variant="secondary" size="sm" onClick={() => store.refresh(true)}>Try again</UI.Btn>} />
                    : <UI.EmptyState compact icon={<UI.Icon shape="refresh" />} header="Loading plugins…" subtext="Getting the list from the plugin store." className="py-6" />}
            </Card>
        );
    }

    const plugins = [...store.index.plugins].sort((a, b) => a.name.localeCompare(b.name));
    const tags = [...new Set(plugins.flatMap(p => p.tags))].sort();
    const q = query.trim().toLowerCase();
    const shown = plugins.filter(p =>
        (tag === "all" || (tag === "installed" ? !!store.installed[p.name] : p.tags.includes(tag)))
        && (!q || [p.name, p.description, ...p.authors.map(a => a.name), ...p.tags].some(s => s.toLowerCase().includes(q))));
    const updates = plugins.filter(p => hasUpdate(p, store.installed[p.name]) && compatibility(p, platform, MEDALMOD_VERSION).ok);

    return (
        <>
            <div className="flex w-full items-center gap-3">
                <div className="min-w-0 flex-1">
                    <UI.SearchInput input={query} placeholder={`Search ${plugins.length} plugin${plugins.length === 1 ? "" : "s"} in the store`} onChange={(e: any) => setQuery(e.target.value)} onSubmit={() => { }} />
                </div>
                <Dropdown
                    value={tag}
                    onChange={setTag}
                    className="w-44"
                    groups={[
                        { options: [{ value: "all", label: "All plugins" }, { value: "installed", label: "Installed" }] },
                        { label: "Tags", options: tags.map(t => ({ value: t, label: t[0].toUpperCase() + t.slice(1) })) },
                    ]}
                />
                <UI.Btn variant="ghost" size="md" title="Check the store again" aria-label="Check the store again" disabled={store.loading} onClick={() => store.refresh(true)}>
                    <UI.Icon shape="refresh" size={16} />
                </UI.Btn>
            </div>
            {failure && (
                <Card className="w-full flex-row items-center justify-between gap-3 py-3" style={{ borderColor: "var(--color-danger-500, #e5484d)" }}>
                    <span className="text-sm text-foreground-0">{failure}</span>
                    <UI.Btn variant="ghost" size="sm" onClick={() => setFailure(null)}>Dismiss</UI.Btn>
                </Card>
            )}
            <Group
                title="Plugin store"
                count={shown.length}
                description={<>
                    {"Plugins from other people, reviewed and tried in Medal before they're listed. They start as soon as they're installed; ones that run code on your PC or change Medal's code need a restart. "}
                    <a href={STORE_REPO_URL} className="text-brand-primary-400 hover:underline" onClick={(e: any) => { e.preventDefault(); openExternal(`${STORE_REPO_URL}/blob/main/CONTRIBUTING.md`); }}>Publish your own</a>
                </>}
                action={updates.length > 1 && (
                    <UI.Btn variant="brand" size="md" onClick={() => updates.forEach(p => { if (!store.installed[p.name]?.modified) install(p); })}>
                        Update all ({updates.length})
                    </UI.Btn>
                )}
            >
                {shown.length
                    ? (
                        <div {...grid(2)}>
                            {shown.map(p => (
                                <StoreCard
                                    key={p.name}
                                    plugin={p}
                                    installed={store.installed[p.name]}
                                    busy={!!busy[p.name]}
                                    platform={platform}
                                    onInstall={() => requestInstall(p)}
                                    onUninstall={() => uninstall(p)}
                                />
                            ))}
                        </div>
                    )
                    : <UI.EmptyState compact icon={<UI.Icon shape="search" />} header={plugins.length ? "No plugins match" : "The store is empty"} subtext={plugins.length ? "Try a different search or filter." : "Check back soon."} className="py-6" />}
            </Group>
            {pending && (
                <UI.ConfirmDialog
                    headerLabel={pending.kind === "native" ? `Install ${pending.plugin.name}?` : `Update ${pending.plugin.name}?`}
                    subHeaderLabel={<span style={{ display: "block", maxWidth: "28rem" }}>
                        {pending.kind === "native"
                            ? "This plugin runs its own code on your PC, outside Medal's window. It gets the same access as Medal itself: "
                            + "it can read and change your files, start programs and use your network. It was reviewed before being listed, "
                            + "but only install it if you trust it."
                            : `${pending.plugin.name}.js was edited on this PC since it was installed. Updating replaces it with the store's version, and your changes are lost.`}
                    </span>}
                    cancelLabel="Cancel"
                    confirmLabel={pending.kind === "native" ? "Install" : "Update"}
                    onClose={() => setPending(null)}
                    onConfirm={() => { install(pending.plugin); setPending(null); }}
                />
            )}
        </>
    );
}
