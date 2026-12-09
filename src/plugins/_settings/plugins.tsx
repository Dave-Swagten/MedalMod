import { DOCS_URL, SITE_DOCS_URL } from "../../shared/constants.ts";
import { needsRestart, type Plugin, waitingForRestart } from "../../shared/definePlugin.ts";
import { hasUpdate, type InstalledInfo, type StorePlugin } from "../../shared/store.ts";
import { BrowseTab, updateCount, useStore } from "./browse.tsx";
import { Card, grid, Group, openExternal, OptionControl, PageHeader, RestartNotice, SettingRow, UI, useRerender } from "./ui.tsx";

type Filter = "all" | "on" | "off";
type View = "installed" | "browse";

function PluginCard({ plugin, failed, fromStore, storeEntry, onToggle, onSettings, onShowInStore }: {
    plugin: Plugin;
    failed: number;
    /** Installed from the plugin store */
    fromStore?: InstalledInfo;
    storeEntry?: StorePlugin;
    onToggle(): void;
    onSettings(): void;
    onShowInStore(): void;
}) {
    const on = MedalMod.isEnabled(plugin);
    const hasOptions = Object.keys(plugin.options ?? {}).length > 0;
    const update = !!storeEntry && hasUpdate(storeEntry, fromStore);
    return (
        <Card id={`medalmod-plugin-${plugin.name}`}>
            <div className="flex items-start justify-between gap-3">
                {/* a plugin that is off is faded, its switch is not */}
                <div className="flex min-w-0 flex-col gap-1.5" style={on ? undefined : { opacity: 0.6 }}>
                    <span className="truncate text-base font-semibold text-foreground-0">{plugin.name}</span>
                    {(plugin.native || !!failed || fromStore || waitingForRestart(plugin)) && (
                        <div className="flex flex-wrap gap-1">
                            {waitingForRestart(plugin) && <UI.Badge variant="brand">Restart Medal to finish loading</UI.Badge>}
                            {fromStore && <UI.Badge variant="secondary">From the store</UI.Badge>}
                            {update && (
                                <button type="button" className="cursor-pointer" onClick={onShowInStore} title="Open it in Browse">
                                    <UI.Badge variant="brand">Update available</UI.Badge>
                                </button>
                            )}
                            {plugin.native && <UI.Badge variant="warning">Runs code on your PC</UI.Badge>}
                            {!!failed && <UI.Badge variant="danger">{failed} change{failed > 1 ? "s" : ""} didn't apply</UI.Badge>}
                        </div>
                    )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                    {hasOptions && (
                        <UI.Btn variant="ghost" size="sm" title={`${plugin.name} settings`} aria-label={`${plugin.name} settings`} onClick={onSettings}>
                            <UI.Icon shape="settings-filled" size={16} />
                        </UI.Btn>
                    )}
                    <UI.Switch checked={on} onCheckedChange={onToggle} />
                </div>
            </div>
            <span className="line-clamp-2 text-sm text-foreground-300" style={on ? undefined : { opacity: 0.6 }}>{plugin.description}</span>
            {!!failed && (
                <span className="text-xs text-foreground-500">This version of Medal changed the code this plugin edits, so it may not work until the plugin is updated.</span>
            )}
        </Card>
    );
}

function SettingsDialog({ plugin, onClose, onSaved }: { plugin: Plugin; onClose(): void; onSaved(restart: boolean): void; }) {
    return (
        <UI.Dialog open onOpenChange={(open: boolean) => { if (!open) onClose(); }}>
            <UI.DialogContent style={{ maxWidth: 600 }}>
                <div className="flex flex-col items-center gap-2 text-center" style={{ paddingInline: 32 }}>
                    <UI.DialogTitle className="m-0 text-xl">{plugin.name}</UI.DialogTitle>
                    <UI.DialogDescription>{plugin.description}</UI.DialogDescription>
                </div>
                <div className="flex flex-col divide-y divide-stroke-0/16 rounded-lg bg-third-layer px-4 [&>*]:py-4">
                    {Object.entries(plugin.options ?? {}).map(([name, option]) => (
                        <SettingRow
                            key={name}
                            id={`medalmod-option-${plugin.name}-${name}`}
                            title={option.label ?? name}
                            description={<>
                                {option.description}
                                {option.restartNeeded && <span className="block">Applies after restarting Medal.</span>}
                            </>}
                        >
                            <OptionControl plugin={plugin} name={name} option={option} onSaved={() => onSaved(!!option.restartNeeded)} />
                        </SettingRow>
                    ))}
                </div>
                <UI.DialogFooter>
                    <UI.Btn variant="brand" size="md" onClick={onClose}>Done</UI.Btn>
                </UI.DialogFooter>
            </UI.DialogContent>
        </UI.Dialog>
    );
}

export function PluginsPage() {
    const { useEffect, useState } = MedalMod.React;
    const rerender = useRerender();
    const [restartPending, setRestartPending] = useState(false);
    const [failures, setFailures] = useState({} as Record<string, string[]>);
    const [settingsOf, setSettingsOf] = useState(null as Plugin | null);
    const [query, setQuery] = useState("");
    const [filter, setFilter] = useState("all" as Filter);
    // a plugin with native code waiting for the user to confirm the warning
    const [confirming, setConfirming] = useState(null as Plugin | null);
    const [view, setView] = useState("installed" as View);
    const [platform, setPlatform] = useState("");
    const store = useStore();
    const updates = updateCount(store);

    useEffect(() => {
        MedalModNative.getPatchFailures().then(setFailures);
        MedalModNative.getInfo().then(i => setPlatform(i.platform));
        // plugins added, changed or removed in the plugins folder show up right away
        return MedalMod.onPluginsChanged(() => {
            rerender();
            store.refresh();
        });
    }, []);

    const setEnabled = (p: Plugin, enabled: boolean) => {
        // keeps the plugin's option values
        (MedalMod.settings.plugins[p.name] ??= {}).enabled = enabled;
        MedalMod.saveSettings();
        if (needsRestart(p)) setRestartPending(true);
        else if (enabled) MedalMod.startPlugin(p);
        else MedalMod.stopPlugin(p);
        rerender();
    };
    const toggle = (p: Plugin) => {
        const enabled = !MedalMod.isEnabled(p);
        if (enabled && p.native) setConfirming(p);
        else setEnabled(p, enabled);
    };

    const all = Object.values(MedalMod.plugins).filter(p => !p.required);
    const q = query.trim().toLowerCase();
    const filtered = q || filter !== "all";
    const shown = all.filter(p =>
        (!q || p.name.toLowerCase().includes(q) || p.description.toLowerCase().includes(q))
        && (filter === "all" || MedalMod.isEnabled(p) === (filter === "on")));
    const builtIn = shown.filter(p => !p.userPlugin);
    const yours = shown.filter(p => p.userPlugin);
    const yoursTotal = all.filter(p => p.userPlugin).length;

    const cards = (list: Plugin[]) => (
        <div {...grid(2)}>
            {list.map(p => (
                <PluginCard
                    key={p.name}
                    plugin={p}
                    failed={failures[p.name]?.length ?? 0}
                    fromStore={p.userPlugin ? store.installed[p.name] : undefined}
                    storeEntry={store.index?.plugins.find(s => s.name === p.name)}
                    onToggle={() => toggle(p)}
                    onSettings={() => setSettingsOf(p)}
                    onShowInStore={() => setView("browse")}
                />
            ))}
        </div>
    );
    const noMatch = <UI.EmptyState compact icon={<UI.Icon shape="search" />} header="No plugins match" subtext="Try a different search or filter." className="py-6" />;

    return (
        <UI.Page>
            <PageHeader icon="shapes-filled" title="Plugins" description="Turn plugins on or off. Plugins that change Medal's code apply after a restart." />
            {restartPending && <RestartNotice text="Restart Medal to apply your plugin changes." />}
            <UI.Tabs variant="underline" value={view} onValueChange={(v: View) => setView(v)} className="w-full">
                <UI.TabsList>
                    <UI.TabsTrigger value="installed">Installed</UI.TabsTrigger>
                    <UI.TabsTrigger value="browse">
                        <span className="inline-flex items-center gap-1.5">
                            Browse
                            {updates > 0 && <UI.Badge variant="brand">{updates}</UI.Badge>}
                        </span>
                    </UI.TabsTrigger>
                </UI.TabsList>
            </UI.Tabs>
            {view === "browse" && platform && <BrowseTab store={store} platform={platform} onChanged={(restart: boolean) => { if (restart) setRestartPending(true); }} />}
            {view === "installed" && <>
                <div className="flex w-full items-center gap-3">
                    <div className="min-w-0 flex-1">
                        <UI.SearchInput input={query} placeholder={`Search ${all.length} plugin${all.length === 1 ? "" : "s"}`} onChange={(e: any) => setQuery(e.target.value)} onSubmit={() => { }} />
                    </div>
                    <UI.Tabs variant="pill" value={filter} onValueChange={(v: Filter) => setFilter(v)}>
                        <UI.TabsList>
                            <UI.TabsTrigger value="all">All</UI.TabsTrigger>
                            <UI.TabsTrigger value="on">On</UI.TabsTrigger>
                            <UI.TabsTrigger value="off">Off</UI.TabsTrigger>
                        </UI.TabsList>
                    </UI.Tabs>
                </div>
                <Group title="Built-in plugins" count={builtIn.length} description="Come with MedalMod and update with it.">
                    {builtIn.length ? cards(builtIn) : noMatch}
                </Group>
                <Group
                    title="Your plugins"
                    count={yours.length}
                    description="Plugins from the store, and ones you put in the plugins folder. New files show up here right away."
                    action={
                        <div className="flex items-center gap-2">
                            <UI.Btn variant="secondary" size="md" onClick={() => MedalModNative.openFolder("plugins")}><UI.Icon shape="library-filled" size={16} />Plugins folder</UI.Btn>
                            <UI.Btn variant="brand" size="md" onClick={() => setView("browse")}><UI.Icon shape="search" size={16} />Browse plugins</UI.Btn>
                        </div>
                    }
                >
                    {yours.length
                        ? cards(yours)
                        : filtered && yoursTotal
                            ? noMatch
                            : (
                                <Card className="w-full border-dashed">
                                    <UI.EmptyState
                                        compact
                                        icon={<UI.Icon shape="shapes" />}
                                        header="No plugins of your own yet"
                                        subtext="Find plugins under Browse, or put a plugin's .js file in the plugins folder."
                                        className="py-4"
                                        button={<UI.Btn variant="secondary" size="sm" onClick={() => openExternal(`${SITE_DOCS_URL}plugins/`)}>How to write a plugin</UI.Btn>}
                                    />
                                </Card>
                            )}
                </Group>
            </>}
            {settingsOf && (
                <SettingsDialog plugin={settingsOf} onClose={() => setSettingsOf(null)} onSaved={restart => { if (restart) setRestartPending(true); rerender(); }} />
            )}
            {confirming && (
                <UI.ConfirmDialog
                    headerLabel={`Turn on ${confirming.name}?`}
                    // Medal's dialog grows to fit its text; keep the warning readable
                    subHeaderLabel={<span style={{ display: "block", maxWidth: "28rem" }}>
                        This plugin runs its own code on your PC, outside Medal's window. It gets the same access as Medal itself:
                        it can read and change your files, start programs and use your network. Only turn it on if you trust where it came from.
                    </span>}
                    cancelLabel="Cancel"
                    confirmLabel="Turn on"
                    onClose={() => setConfirming(null)}
                    onConfirm={() => { setEnabled(confirming, true); setConfirming(null); }}
                >
                    <p className="text-center text-sm text-foreground-300">
                        {"Learn more about plugins in the "}
                        {/* a normal link would navigate Medal's own window */}
                        <a href={DOCS_URL} className="text-brand-primary-400 hover:underline" onClick={(e: any) => { e.preventDefault(); openExternal(DOCS_URL); }}>MedalMod docs</a>.
                    </p>
                </UI.ConfirmDialog>
            )}
        </UI.Page>
    );
}
