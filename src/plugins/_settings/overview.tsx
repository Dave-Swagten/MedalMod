import { BUILTIN_THEMES } from "../../shared/catppuccin.ts";
import { DISCORD_URL, GITHUB_URL, SITE_DOCS_URL } from "../../shared/constants.ts";
import { Action, Card, go, grid, Group, openExternal, PageHeader, Stat, UI } from "./ui.tsx";

const PLATFORMS: Record<string, string> = { win32: "Windows", linux: "Linux", darwin: "macOS" };

function Hero({ info, on, total }: { info: { medalVersion: string; platform: string; } | null; on: number; total: number; }) {
    return (
        <Card tone="brand" className="w-full flex-row items-center justify-between gap-6 p-5">
            <div className="flex min-w-0 flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xl font-bold text-foreground-0">MedalMod</span>
                    <UI.Badge variant="brand">{MEDALMOD_VERSION}</UI.Badge>
                    <UI.Badge variant="success">Running</UI.Badge>
                </div>
                <span className="text-sm text-foreground-300">
                    {on} of {total} plugins on
                    {info && <> in Medal {info.medalVersion} on {PLATFORMS[info.platform] ?? info.platform}</>}.
                </span>
            </div>
            <span className="shrink-0 text-brand-primary-400"><UI.Icon shape="medal-shield-filled" size={48} /></span>
        </Card>
    );
}

export function OverviewPage() {
    const { useEffect, useState } = MedalMod.React;
    const [info, setInfo] = useState(null);
    const [failures, setFailures] = useState(null as Record<string, string[]> | null);
    useEffect(() => {
        MedalModNative.getInfo().then(setInfo);
        MedalModNative.getPatchFailures().then(setFailures);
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
            <Hero info={info} on={on} total={plugins.length} />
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
