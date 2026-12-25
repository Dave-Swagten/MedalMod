import { BUILTIN_THEMES } from "../../shared/builtinThemes.ts";
import { DISCORD_URL, GITHUB_URL, SITE_DOCS_URL } from "../../shared/constants.ts";
import type { UpdateState } from "../../shared/ipc.ts";
import { Changelog } from "./changelog.tsx";
import { ShareLogs } from "./shareLogs.tsx";
import { HOME, START_PAGES } from "./startPage.ts";
import { Card, Dropdown, go, grid, Group, onUpdateStateChange, openExternal, SettingRow, UI, useRerender } from "./ui.tsx";

const PLATFORMS: Record<string, string> = { win32: "Windows", linux: "Linux", darwin: "macOS" };

/** A big clickable number or word, centred, e.g. "4 / 5 · Plugins on" */
function Tile({ icon, label, value, colour, onClick }: { icon: string; label: string; value: any; colour?: string; onClick(): void; }) {
    return (
        <Card onClick={onClick} className="items-center justify-center gap-1 py-5 text-center">
            <span className="mb-1 flex size-8 items-center justify-center rounded-lg bg-neutral-0/8" style={{ color: colour ?? "var(--color-foreground-300)" }}>
                <UI.Icon shape={icon} size={18} />
            </span>
            <span className="max-w-full truncate text-2xl font-bold" style={{ color: colour ?? "var(--color-foreground-0)" }}>{value}</span>
            <span className="text-xs font-semibold text-foreground-300">{label}</span>
        </Card>
    );
}

interface StatusProps {
    info: { medalVersion: string; platform: string; } | null;
    update: UpdateState | null;
    on: number;
    total: number;
    theme: string;
    failed: number | null;
}

/** Version, what's on, and the restart button */
function Status({ info, update, on, total, theme, failed }: StatusProps) {
    const ready = update?.status === "ready" ? update.version : null;
    return (
        <>
            <Card tone="brand" className="w-full gap-4 p-5">
                <div className="flex items-center gap-4">
                    <span className="shrink-0 text-brand-primary-400"><UI.Icon shape="medal-shield-filled" size={40} /></span>
                    <div className="flex min-w-0 flex-1 flex-col gap-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xl font-bold text-foreground-0">MedalMod</span>
                            <UI.Badge variant="brand">{MEDALMOD_VERSION}</UI.Badge>
                            {ready ? <UI.Badge variant="info">{ready} ready</UI.Badge> : <UI.Badge variant="success">Running</UI.Badge>}
                        </div>
                        <span className="text-sm text-foreground-300">
                            {ready
                                ? <>MedalMod {ready} is downloaded. Restart Medal to start using it.</>
                                : info ? <>In Medal {info.medalVersion} on {PLATFORMS[info.platform] ?? info.platform}</> : "Plugins and themes for Medal"}
                        </span>
                    </div>
                    {ready
                        ? <UI.Btn variant="brand" size="md" className="shrink-0" onClick={() => MedalModNative.relaunch()}>Restart to update</UI.Btn>
                        : <UI.Btn variant="secondary" size="md" className="shrink-0" onClick={() => MedalModNative.relaunch()}>Restart Medal</UI.Btn>}
                </div>
            </Card>
            <div {...grid(3)}>
                <Tile icon="shapes-filled" label="Plugins on" value={`${on} / ${total}`} onClick={() => go("/settings/medalmod-plugins")} />
                <Tile icon="color-picker" label="Theme" value={theme} onClick={() => go("/settings/medalmod-themes")} />
                <Tile
                    icon={failed ? "warning-filled" : "check-circle-filled"}
                    label="Changes to Medal"
                    value={failed == null ? "…" : failed ? `${failed} didn't apply` : "All applied"}
                    colour={failed ? "var(--color-danger-400)" : undefined}
                    onClick={() => go("/settings/medalmod-plugins")}
                />
            </div>
        </>
    );
}

function updateText(u: UpdateState | null) {
    switch (u?.status) {
        case undefined: case "idle": return "Checks for new versions a little after Medal starts, then every few hours.";
        case "checking": return "Checking for updates…";
        case "latest": return `You have the latest version. Last checked at ${new Date(u.checkedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}.`;
        case "available": return `MedalMod ${u.version} is out.`;
        case "downloading": return `Downloading MedalMod ${u.version}…`;
        case "ready": return `MedalMod ${u.version} is ready. Restart Medal to start using it.`;
        case "error": return `The last update failed: ${u.error}`;
    }
}

/** Start page and updates, as rows in one card like Medal's own settings */
function Settings({ update }: { update: UpdateState | null; }) {
    const rerender = useRerender();
    const startPage = MedalMod.settings.startPage ?? HOME;
    const auto = MedalMod.settings.autoUpdate ?? true;
    const status = update?.status;
    const action = status === "unsupported"
        ? null
        : status === "ready"
            ? <UI.Btn variant="brand" size="md" onClick={() => MedalModNative.relaunch()}>Restart to update</UI.Btn>
            : status === "available"
                ? <UI.Btn variant="brand" size="md" onClick={() => MedalModNative.checkForUpdates(true)}>Update now</UI.Btn>
                : <UI.Btn variant="secondary" size="md" disabled={status === "checking" || status === "downloading"} onClick={() => MedalModNative.checkForUpdates()}>Check now</UI.Btn>;

    return (
        <Group title="Settings">
            <div className="flex w-full flex-col divide-y divide-stroke-0/16 rounded-xl border border-stroke-0/16 bg-second-layer px-4 [&>*]:py-4">
                <SettingRow id="medalmod-start-page" title="Start Medal on" description="The page Medal opens on when it starts.">
                    <Dropdown
                        value={startPage}
                        groups={START_PAGES}
                        onChange={path => {
                            if (path === HOME) delete MedalMod.settings.startPage;
                            else MedalMod.settings.startPage = path;
                            MedalMod.saveSettings();
                            rerender();
                        }}
                    />
                </SettingRow>
                {status !== "unsupported" && (
                    <SettingRow
                        id="medalmod-auto-update"
                        title="Update automatically"
                        description="Downloads new versions in the background. They start the next time Medal starts."
                    >
                        <UI.Switch
                            checked={auto}
                            onCheckedChange={(v: boolean) => {
                                MedalMod.settings.autoUpdate = v;
                                MedalMod.saveSettings();
                                rerender();
                                if (v) MedalModNative.checkForUpdates();
                            }}
                        />
                    </SettingRow>
                )}
                {action && (
                    <SettingRow id="medalmod-update-status" title="Updates" description={updateText(update)}>
                        {action}
                    </SettingRow>
                )}
            </div>
        </Group>
    );
}

/** One line of a footer card: icon, name, what it does, and where it goes */
function LinkRow({ icon, label, description, external, onClick }: { icon: string; label: string; description: string; external?: boolean; onClick(): void; }) {
    return (
        <button className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-neutral-0/4" onClick={onClick}>
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-neutral-0/8 text-foreground-300">
                <UI.Icon shape={icon} size={16} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium text-foreground-0">{label}</span>
                <span className="truncate text-xs text-foreground-500">{description}</span>
            </span>
            <span className="shrink-0 text-foreground-500"><UI.Icon shape={external ? "external-link" : "chevron-right"} size={16} /></span>
        </button>
    );
}

function LinkCard({ id, title, children }: { id: string; title: string; children?: any; }) {
    return (
        <Card id={id} className="gap-0 overflow-hidden" style={{ padding: 0 }}>
            <span className="px-4 pt-3 pb-1 text-xs font-semibold uppercase tracking-wider text-foreground-500">{title}</span>
            <div className="flex flex-col divide-y divide-stroke-0/16">{children}</div>
        </Card>
    );
}

/** Your MedalMod files on the left, help and community on the right */
function Footer() {
    return (
        <div {...grid(2)}>
            <LinkCard id="medalmod-your-files" title="Your files">
                <LinkRow icon="shapes-filled" label="Plugins folder" description="Drop-in plugins (.js)" onClick={() => MedalModNative.openFolder("plugins")} />
                <LinkRow icon="color-picker" label="Themes folder" description="Your themes (.css)" onClick={() => MedalModNative.openFolder("themes")} />
                <LinkRow icon="code" label="QuickCSS" description="Small CSS tweaks of your own" onClick={() => go("/settings/medalmod-css")} />
                <LinkRow icon="library-filled" label="Data folder" description="Settings and everything above" onClick={() => MedalModNative.openFolder("data")} />
            </LinkCard>
            <LinkCard id="medalmod-help" title="Help and community">
                <LinkRow icon="info-filled" label="Documentation" description="Guides for plugins and themes" external onClick={() => openExternal(SITE_DOCS_URL)} />
                <LinkRow icon="social-discord" label="Discord" description="Questions and plugin ideas" external onClick={() => openExternal(DISCORD_URL)} />
                <LinkRow icon="link" label="GitHub" description="Source code and releases" external onClick={() => openExternal(GITHUB_URL)} />
                <LinkRow icon="warning-filled" label="Report a bug" description="Something broken? Tell us" external onClick={() => openExternal(`${GITHUB_URL}/issues`)} />
            </LinkCard>
        </div>
    );
}

export function OverviewPage() {
    const { useEffect, useState } = MedalMod.React;
    const [info, setInfo] = useState(null);
    const [failures, setFailures] = useState(null as Record<string, string[]> | null);
    const [update, setUpdate] = useState(null as UpdateState | null);
    useEffect(() => {
        MedalModNative.getInfo().then(setInfo);
        MedalModNative.getPatchFailures().then(setFailures);
        MedalModNative.getUpdateState().then(setUpdate);
        return onUpdateStateChange(setUpdate);
    }, []);

    const plugins = Object.values(MedalMod.plugins).filter(p => !p.required);
    const on = plugins.filter(p => MedalMod.isEnabled(p)).length;
    const themes = MedalMod.settings.enabledThemes;
    const builtin = BUILTIN_THEMES.find(t => themes.includes(t.id));
    const theme = builtin?.name ?? (themes[0]?.replace(/\.css$/, "") ?? "Medal");
    const failed = failures && Object.values(failures as Record<string, string[]>).reduce((n, list) => n + list.length, 0);

    return (
        <UI.Page>
            <Status
                info={info}
                update={update}
                on={on}
                total={plugins.length}
                theme={themes.length > 1 ? `${theme} +${themes.length - 1}` : theme}
                failed={failed}
            />
            <Settings update={update} />
            <ShareLogs />
            <Changelog medaltvLinux={info ? info.medaltvLinuxVersion ?? null : undefined} />
            <Footer />
        </UI.Page>
    );
}
