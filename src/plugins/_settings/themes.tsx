import { accentChoices, accentOf, BUILTIN_THEMES, type BuiltinTheme, isBuiltinTheme } from "../../shared/builtinThemes.ts";
import { Card, go, grid, Group, PageHeader, UI, useRerender } from "./ui.tsx";

interface Colours { window: string; sidebar: string; card: string; text: string; muted: string; accent: string; }

// Medal's own colours, as Medal defines them
const MEDAL: Colours = {
    window: "oklch(0% 0 0)",
    sidebar: "oklch(15.95% .0021 286.16)",
    card: "oklch(20.06% .002 286.22)",
    text: "oklch(100% 0 0)",
    muted: "oklch(47.83% .0083 304.1)",
    accent: "oklch(90.73% .21 125.71)",
};

/** A tiny drawing of Medal's window in a theme's colours */
function Preview({ c }: { c: Colours; }) {
    const line = (width: string, colour: string) => <div style={{ height: 4, width, borderRadius: 2, background: colour }} />;
    return (
        <div className="flex overflow-hidden rounded-lg" style={{ aspectRatio: "16 / 9", background: c.window }}>
            <div className="flex flex-col items-center gap-1.5 py-2" style={{ width: "14%", background: c.sidebar }}>
                {[c.accent, c.muted, c.muted, c.muted].map((col, i) => <div key={i} style={{ width: 8, height: 8, borderRadius: 3, background: col }} />)}
            </div>
            <div className="flex flex-1 flex-col gap-2 p-2.5">
                {line("45%", c.text)}
                <div className="flex flex-1 gap-2">
                    {[0, 1].map(i => (
                        <div key={i} className="flex flex-1 flex-col justify-end gap-1 p-1.5" style={{ borderRadius: 6, background: c.card }}>
                            {line("70%", c.text)}
                            {line("45%", c.muted)}
                        </div>
                    ))}
                </div>
                <div style={{ alignSelf: "flex-start", height: 10, width: "30%", borderRadius: 5, background: c.accent }} />
            </div>
        </div>
    );
}

function ThemeCard({ name, note, colours, active, onClick }: { name: string; note: string; colours: Colours | null; active: boolean; onClick(): void; }) {
    return (
        <Card selected={active} onClick={onClick} className="gap-2.5 p-2.5">
            {colours
                ? <Preview c={colours} />
                : (
                    <div className="flex items-center justify-center rounded-lg bg-third-layer text-foreground-500" style={{ aspectRatio: "16 / 9" }}>
                        <UI.Icon shape="code" size={24} />
                    </div>
                )}
            <div className="flex items-center justify-between gap-2 px-1">
                <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-semibold text-foreground-0">{name}</span>
                    <span className="truncate text-xs text-foreground-500">{note}</span>
                </span>
                {active && <span className="shrink-0 text-brand-primary-400"><UI.Icon shape="check-circle-filled" size={18} /></span>}
            </div>
        </Card>
    );
}

export function ThemesPage() {
    const { useEffect, useState } = MedalMod.React;
    const rerender = useRerender();
    const [files, setFiles] = useState(null as string[] | null);
    const themes = MedalMod.plugins.Themes;

    useEffect(() => {
        const refresh = () => { MedalModNative.listThemes().then(list => setFiles(list.filter(f => !isBuiltinTheme(f)))); };
        refresh();
        return themes.onThemesChange(refresh);
    }, []);

    const enabled: string[] = MedalMod.settings.enabledThemes;
    const save = (next: string[]) => {
        MedalMod.settings.enabledThemes = next;
        MedalMod.saveSettings();
        themes.reloadThemes();
        rerender();
    };
    // Medal's own look and the built-in themes all set Medal's colours, so one of them at a time
    const pickBuiltin = (id: string | null) => save([...enabled.filter(f => !isBuiltinTheme(f)), ...(id && !enabled.includes(id) ? [id] : [])]);
    const toggleFile = (file: string) => save(enabled.includes(file) ? enabled.filter(f => f !== file) : [...enabled, file]);

    const chosen = MedalMod.settings.themeAccent;
    const current = BUILTIN_THEMES.find(t => enabled.includes(t.id));
    const accent = current ? accentOf(current, chosen) : null;
    const coloursOf = (t: BuiltinTheme): Colours => {
        const c = t.colours;
        return { window: c.mantle, sidebar: c.crust, card: c.surface0, text: c.text, muted: c.overlay0, accent: t.accents[accentOf(t, chosen)] };
    };

    return (
        <UI.Page>
            <PageHeader icon="color-picker" title="Themes" description="Change how Medal looks. Click a theme to use it; it applies right away." />
            <Group id="medalmod-theme-colours" title="Colours" description="Medal's own look, or one of the built-in themes.">
                <div {...grid(5)}>
                    <ThemeCard name="Medal" note="Default" colours={MEDAL} active={!current} onClick={() => pickBuiltin(null)} />
                    {BUILTIN_THEMES.map(t => (
                        <ThemeCard
                            key={t.id}
                            name={t.short}
                            note={`${t.family === t.short || t.family === "MedalMod" ? "" : `${t.family} · `}${t.light ? "Light" : "Dark"}`}
                            colours={coloursOf(t)}
                            active={t.id === current?.id}
                            onClick={() => pickBuiltin(t.id)}
                        />
                    ))}
                </div>
            </Group>
            <Group
                id="medalmod-theme-accent"
                title="Accent"
                description={current
                    ? <>Takes the place of Medal's green: <span className="text-foreground-0">{accentChoices(current).find(c => c.value === accent)?.label}</span></>
                    : "Pick a theme above to choose its accent colour."}
            >
                <Card className="w-full flex-row flex-wrap gap-2.5" style={current ? undefined : { opacity: 0.4, pointerEvents: "none" }}>
                    {accentChoices(current ?? BUILTIN_THEMES[1]).map(c => (
                        <button
                            key={c.value}
                            title={c.label}
                            aria-label={c.label}
                            aria-pressed={c.value === accent}
                            disabled={!current}
                            className="size-8 cursor-pointer rounded-full transition-transform hover:scale-110"
                            style={{
                                background: (current ?? BUILTIN_THEMES[1]).accents[c.value],
                                // a ring in the card's colour, then one in the accent's, around the chosen one
                                boxShadow: current && c.value === accent ? `0 0 0 3px var(--color-second-layer), 0 0 0 5px ${current.accents[c.value]}` : undefined,
                            }}
                            onClick={() => { MedalMod.settings.themeAccent = c.value; MedalMod.saveSettings(); themes.reloadThemes(); rerender(); }}
                        />
                    ))}
                </Card>
            </Group>
            <Group
                id="medalmod-your-themes"
                title="Your themes"
                count={files?.length}
                description="Any .css file in the themes folder. These go on top of the colours above, and can be combined."
                action={<UI.Btn variant="secondary" size="md" onClick={() => MedalModNative.openFolder("themes")}><UI.Icon shape="library-filled" size={16} />Themes folder</UI.Btn>}
            >
                <div {...grid(4)}>
                    {(files ?? []).map((file: string) => (
                        <ThemeCard key={file} name={file.replace(/\.css$/, "")} note={file} colours={null} active={enabled.includes(file)} onClick={() => toggleFile(file)} />
                    ))}
                    <Card onClick={() => MedalModNative.openFolder("themes")} className="items-center justify-center gap-1.5 border-dashed p-3 text-center">
                        <span className="text-foreground-500"><UI.Icon shape="plus" size={22} /></span>
                        <span className="text-sm font-semibold text-foreground-0">Add a theme</span>
                        <span className="text-xs text-foreground-500">Put a .css file in the themes folder</span>
                    </Card>
                </div>
            </Group>
            <Card onClick={() => go("/settings/medalmod-css")} className="w-full flex-row items-center justify-between gap-4">
                <span className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-third-layer text-foreground-0"><UI.Icon shape="code" size={18} /></span>
                    <span className="flex flex-col">
                        <span className="text-sm font-semibold text-foreground-0">QuickCSS</span>
                        <span className="text-xs text-foreground-500">Small tweaks of your own, applied after every theme</span>
                    </span>
                </span>
                <span className="text-foreground-500"><UI.Icon shape="chevron-right" size={18} /></span>
            </Card>
        </UI.Page>
    );
}
