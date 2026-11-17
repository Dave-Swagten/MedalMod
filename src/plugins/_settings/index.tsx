import { getSettingsUI, type SettingsUI } from "../../renderer/medal.ts";
import { DOCS_URL } from "../../shared/constants.ts";
import definePlugin, { needsRestart, type Plugin } from "../../shared/definePlugin.ts";

// Medal's own bridge to its main process (exposed by Medal's preload)
declare const MedalIPC: any;

// set by route() before either page renders
let UI: SettingsUI;

const textarea = "h-80 w-full resize-y rounded-lg border border-stroke-0/16 bg-neutral-0/4 p-3 font-mono text-sm text-foreground-0 outline-none focus:border-stroke-0/40";

function SectionHeader({ title, children }: { title: string; children?: any; }) {
    return (
        <div className="flex items-center justify-between gap-4">
            <UI.SectionTitle>{title}</UI.SectionTitle>
            {children}
        </div>
    );
}

function SettingRow({ id, title, description, children }: { id: string; title: any; description?: any; children?: any; }) {
    return (
        <UI.Row
            id={id}
            title={<UI.RowTitle>{title}</UI.RowTitle>}
            description={description && <UI.RowDescription>{description}</UI.RowDescription>}
            handler={children && <UI.RowHandler>{children}</UI.RowHandler>}
        />
    );
}

const FolderButton = ({ folder, label }: { folder: "plugins" | "themes"; label: string; }) => (
    <UI.Button variant="secondary" size="medium" onClick={() => MedalModNative.openFolder(folder)}>{label}</UI.Button>
);

function PluginsPage() {
    const { useEffect, useReducer, useState } = MedalMod.React;
    const [, rerender] = useReducer((x: number) => x + 1, 0);
    const [restartPending, setRestartPending] = useState(false);
    const [failures, setFailures] = useState({} as Record<string, string[]>);

    useEffect(() => { MedalModNative.getPatchFailures().then(setFailures); }, []);

    // a plugin with native code waiting for the user to confirm the warning
    const [confirming, setConfirming] = useState(null as Plugin | null);

    useEffect(() => { MedalModNative.getPatchFailures().then(setFailures); }, []);

    const setEnabled = (p: Plugin, enabled: boolean) => {
        MedalMod.settings.plugins[p.name] = { enabled };
        MedalMod.saveSettings();
        if (needsRestart(p)) setRestartPending(true);
        else try {
            enabled ? p.start?.() : p.stop?.();
        } catch (e) {
            console.error(`[MedalMod] Failed to toggle ${p.name}`, e);
        }
        rerender();
    };

    const toggle = (p: Plugin) => {
        const enabled = !MedalMod.isEnabled(p);
        if (enabled && p.native) setConfirming(p);
        else setEnabled(p, enabled);
    };

    const row = (p: Plugin) => {
        const failed = failures[p.name]?.length;
        return (
            <SettingRow
                key={p.name}
                id={`medalmod-plugin-${p.name}`}
                title={<span className="inline-flex items-center gap-1.5">
                    {p.name}
                    {p.native && <UI.Icon shape="warning-filled" size={16} className="text-danger-500" aria-label="Runs custom code" />}
                </span>}
                description={<>
                    {p.description}
                    {p.native && <span className="block text-danger-500">Runs its own code on your PC, outside Medal's window.</span>}
                    {!!failed && <span className="block text-danger-500">{failed} patch{failed > 1 ? "es" : ""} didn't apply on this Medal version, so this plugin may not work.</span>}
                </>}
            >
                <UI.Switch checked={MedalMod.isEnabled(p)} onCheckedChange={() => toggle(p)} />
            </SettingRow>
        );
    };

    const all = Object.values(MedalMod.plugins).filter(p => !p.required);
    const user = all.filter(p => p.userPlugin);

    return (
        <UI.Page>
            <UI.Header
                icon={<UI.Icon shape="shapes-filled" size={64} className="text-foreground-500" />}
                title="Plugins"
                description="Turn MedalMod plugins on or off. Plugins that change Medal's code apply after a restart."
            />
            {restartPending && (
                <UI.Section header={<SectionHeader title="Restart required" />}>
                    <SettingRow id="medalmod-restart" title="Restart Medal to apply your plugin changes.">
                        <UI.Button variant="primary" size="medium" onClick={() => MedalModNative.relaunch()}>Restart Medal</UI.Button>
                    </SettingRow>
                </UI.Section>
            )}
            <UI.Section header={<SectionHeader title="Built-in plugins" />}>
                {all.filter(p => !p.userPlugin).map(row)}
            </UI.Section>
            <UI.Section header={<SectionHeader title="User plugins"><FolderButton folder="plugins" label="Open plugins folder" /></SectionHeader>}>
                {user.length
                    ? user.map(row)
                    : <UI.RowDescription>Put plugin .js files in the plugins folder and restart Medal to load them.</UI.RowDescription>}
            </UI.Section>
            {confirming && (
                <UI.ConfirmDialog
                    headerLabel={`Enable ${confirming.name}?`}
                    // Medal's dialog grows to fit its text; keep the warning readable
                    subHeaderLabel={<span style={{ display: "block", maxWidth: "28rem" }}>
                        This plugin runs its own code on your PC, outside Medal's window. It gets the same access as Medal itself:
                        it can read and change your files, start programs and use your network. Only enable it if you trust where it came from.
                    </span>}
                    cancelLabel="Cancel"
                    confirmLabel="Enable anyway"
                    onClose={() => setConfirming(null)}
                    onConfirm={() => { setEnabled(confirming, true); setConfirming(null); }}
                >
                    <p className="text-center text-sm text-foreground-300">
                        {"Learn more about plugins in the "}
                        {/* a normal link would navigate Medal's own window */}
                        <a href={DOCS_URL} className="text-brand-primary-400 hover:underline" onClick={(e: any) => { e.preventDefault(); MedalIPC.openExternal(DOCS_URL); }}>MedalMod docs</a>.
                    </p>
                </UI.ConfirmDialog>
            )}
        </UI.Page>
    );
}

function ThemesPage() {
    const { useEffect, useReducer, useState } = MedalMod.React;
    const [, rerender] = useReducer((x: number) => x + 1, 0);
    const [files, setFiles] = useState(null as string[] | null);
    const [css, setCss] = useState(null as string | null);
    const [saved, setSaved] = useState(true);
    const themes = MedalMod.plugins.Themes;

    useEffect(() => {
        const refresh = () => { MedalModNative.listThemes().then(setFiles); };
        refresh();
        MedalModNative.getQuickCss().then(setCss);
        return themes.onThemesChange(refresh);
    }, []);

    const toggle = (file: string) => {
        const list = MedalMod.settings.enabledThemes;
        MedalMod.settings.enabledThemes = list.includes(file) ? list.filter(f => f !== file) : [...list, file];
        MedalMod.saveSettings();
        themes.reloadThemes();
        rerender();
    };

    const save = async () => {
        await MedalModNative.setQuickCss(css ?? "");
        setSaved(true);
    };

    return (
        <UI.Page>
            <UI.Header
                icon={<UI.Icon shape="color-picker" size={64} className="text-foreground-500" />}
                title="Themes"
                description="Restyle Medal with theme files and your own CSS. Changes apply live."
            />
            <UI.Section header={<SectionHeader title="Theme files"><FolderButton folder="themes" label="Open themes folder" /></SectionHeader>}>
                {files?.length
                    ? files.map((file: string) => (
                        <SettingRow key={file} id={`medalmod-theme-${file}`} title={file.replace(/\.css$/, "")}>
                            <UI.Switch checked={MedalMod.settings.enabledThemes.includes(file)} onCheckedChange={() => toggle(file)} />
                        </SettingRow>
                    ))
                    : <UI.RowDescription>Put .css theme files in the themes folder; they show up here right away.</UI.RowDescription>}
            </UI.Section>
            <UI.Section header={<SectionHeader title="QuickCSS">
                <div className="flex gap-2">
                    <UI.Button variant="secondary" size="medium" onClick={() => MedalModNative.openQuickCss()}>Open in editor</UI.Button>
                    <UI.Button variant="primary" size="medium" onClick={save} disabled={saved}>{saved ? "Saved" : "Save (Ctrl+S)"}</UI.Button>
                </div>
            </SectionHeader>}>
                <textarea
                    className={textarea}
                    spellCheck={false}
                    value={css ?? "Loading..."}
                    disabled={css == null}
                    onChange={(e: any) => { setCss(e.target.value); setSaved(false); }}
                    onKeyDown={(e: any) => { if (e.ctrlKey && e.key === "s") { e.preventDefault(); save(); } }}
                />
            </UI.Section>
        </UI.Page>
    );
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
                replace: '{path:"medalmod",lazy:()=>$self.route("plugins")},{path:"medalmod-themes",lazy:()=>$self.route("themes")},$&',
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
    async route(page: "plugins" | "themes") {
        UI = await getSettingsUI();
        return { Component: page === "plugins" ? PluginsPage : ThemesPage };
    },
    Sidebar(jsx: any, Group: any, Header: any, Link: any) {
        return jsx.jsxs(Group, {
            children: [
                jsx.jsx(Header, { children: "MedalMod" }),
                jsx.jsx(Link, { to: "/settings/medalmod", children: "Plugins" }),
                jsx.jsx(Link, { to: "/settings/medalmod-themes", children: "Themes" }),
            ],
        });
    },
});
