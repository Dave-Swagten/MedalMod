import { BUILTIN_THEMES } from "../../shared/catppuccin.ts";
import { DISCORD_URL, GITHUB_URL, SITE_DOCS_URL } from "../../shared/constants.ts";
import type { UpdateState } from "../../shared/ipc.ts";
import { Action, Card, go, grid, Group, onUpdateStateChange, openExternal, PageHeader, SettingRow, Stat, UI, useRerender } from "./ui.tsx";

const PLATFORMS: Record<string, string> = { win32: "Windows", linux: "Linux", darwin: "macOS" };

function Hero({ info, on, total, update }: { info: { medalVersion: string; platform: string; } | null; on: number; total: number; update: UpdateState | null; }) {
    const ready = update?.status === "ready" ? update.version : null;
    return (
        <Card tone="brand" className="w-full flex-row items-center justify-between gap-6 p-5">
            <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xl font-bold text-foreground-0">MedalMod</span>
                    <UI.Badge variant="brand">{MEDALMOD_VERSION}</UI.Badge>
                    {ready ? <UI.Badge variant="info">{ready} ready</UI.Badge> : <UI.Badge variant="success">Running</UI.Badge>}
                </div>
                <span className="text-sm text-foreground-300">
                    {ready
                        ? <>MedalMod {ready} is downloaded. Restart Medal to start using it.</>
                        : <>
                            {on} of {total} plugins on
                            {info && <> in Medal {info.medalVersion} on {PLATFORMS[info.platform] ?? info.platform}</>}.
                        </>}
                </span>
            </div>
            {ready
                ? <UI.Btn variant="brand" size="md" className="shrink-0" onClick={() => MedalModNative.relaunch()}>Restart to update</UI.Btn>
                : <span className="shrink-0 text-brand-primary-400"><UI.Icon shape="medal-shield-filled" size={48} /></span>}
        </Card>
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
        case "unsupported": return u.reason;
    }
}

function Updates({ update }: { update: UpdateState | null; }) {
    const rerender = useRerender();
    const auto = MedalMod.settings.autoUpdate ?? true;
    const status = update?.status;
    const action = status === "ready"
        ? <UI.Btn variant="brand" size="md" onClick={() => MedalModNative.relaunch()}>Restart to update</UI.Btn>
        : status === "available"
            ? <UI.Btn variant="brand" size="md" onClick={() => MedalModNative.checkForUpdates(true)}>Update now</UI.Btn>
            : <UI.Btn variant="secondary" size="md" disabled={status === "checking" || status === "downloading"} onClick={() => MedalModNative.checkForUpdates()}>Check now</UI.Btn>;

    if (status === "unsupported") {
        return (
            <Group title="Updates">
                <Card className="w-full flex-row items-center gap-3">
                    <span className="text-foreground-500"><UI.Icon shape="refresh" size={20} /></span>
                    <span className="text-sm text-foreground-300">{update!.reason}</span>
                </Card>
            </Group>
        );
    }
    return (
        <Group title="Updates">
            <div className="flex w-full flex-col divide-y divide-stroke-0/16 rounded-xl border border-stroke-0/16 bg-second-layer px-4 [&>*]:py-4">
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
                <SettingRow id="medalmod-update-status" title={`Version ${MEDALMOD_VERSION}`} description={updateText(update)}>
                    {action}
                </SettingRow>
            </div>
        </Group>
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
            <PageHeader icon="medal-shield-filled" title="MedalMod" description="Plugins and themes for Medal." />
            <Hero info={info} on={on} total={plugins.length} update={update} />
            <div {...grid(3)}>
                <Stat icon="shapes-filled" label="Plugins on" value={`${on} / ${plugins.length}`} onClick={() => go("/settings/medalmod-plugins")} />
                <Stat icon="color-picker" label="Theme" value={themes.length > 1 ? `${theme} +${themes.length - 1}` : theme} onClick={() => go("/settings/medalmod-themes")} />
                <Stat
                    icon={failed ? "warning-filled" : "check-circle-filled"}
                    label="Changes to Medal"
                    value={failed == null ? "…" : failed ? `${failed} didn't apply` : "All applied"}
                    colour={failed ? "var(--color-danger-400)" : undefined}
                    onClick={() => go("/settings/medalmod-plugins")}
                />
            </div>
            <Group title="Quick actions">
                <div {...grid(3, "gap-2")}>
                    <Action icon="refresh" label="Restart Medal" onClick={() => MedalModNative.relaunch()} />
                    <Action icon="code" label="Edit QuickCSS" onClick={() => go("/settings/medalmod-css")} />
                    <Action icon="library-filled" label="Data folder" onClick={() => MedalModNative.openFolder("data")} />
                    <Action icon="shapes-filled" label="Plugins folder" onClick={() => MedalModNative.openFolder("plugins")} />
                    <Action icon="color-picker" label="Themes folder" onClick={() => MedalModNative.openFolder("themes")} />
                    <Action icon="info-filled" label="Documentation" onClick={() => openExternal(SITE_DOCS_URL)} />
                </div>
            </Group>
            <Updates update={update} />
            <Group title="Community" description="Questions, plugin ideas and bug reports.">
                <div {...grid(3, "gap-2")}>
                    <Action icon="social-discord" label="Discord" onClick={() => openExternal(DISCORD_URL)} />
                    <Action icon="link" label="GitHub" onClick={() => openExternal(GITHUB_URL)} />
                    <Action icon="warning-filled" label="Report a bug" onClick={() => openExternal(`${GITHUB_URL}/issues`)} />
                </div>
            </Group>
        </UI.Page>
    );
}
