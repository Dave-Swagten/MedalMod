import { Card, PageHeader, UI } from "./ui.tsx";

export function QuickCssPage() {
    const { useEffect, useState } = MedalMod.React;
    const [css, setCss] = useState(null as string | null);
    const [saved, setSaved] = useState(true);

    useEffect(() => { MedalModNative.getQuickCss().then(setCss); }, []);

    const save = async () => {
        await MedalModNative.setQuickCss(css ?? "");
        setSaved(true);
    };

    return (
        <UI.Page>
            <PageHeader icon="code" title="QuickCSS" description="Your own CSS, applied after every theme. Saved changes apply right away." />
            <Card className="w-full gap-4">
                <div className="flex items-center justify-between gap-4">
                    <span className="text-xs text-foreground-500">
                        Medal's colours are variables like <code className="text-foreground-300">--color-brand-primary-400</code>; with a Catppuccin theme on, its palette is there too (<code className="text-foreground-300">--ctp-mauve</code>, <code className="text-foreground-300">--ctp-accent</code>).
                    </span>
                    <div className="flex shrink-0 gap-2">
                        <UI.Btn variant="secondary" size="md" onClick={() => MedalModNative.openQuickCss()}>Open in editor</UI.Btn>
                        <UI.Btn variant="brand" size="md" onClick={save} disabled={saved}>{saved ? "Saved" : "Save (Ctrl+S)"}</UI.Btn>
                    </div>
                </div>
                <textarea
                    className="w-full resize-y rounded-lg border border-stroke-0/16 bg-first-layer p-4 font-mono text-sm text-foreground-0 outline-none focus:border-stroke-0/40"
                    style={{ minHeight: "55vh", tabSize: 4 }}
                    spellCheck={false}
                    value={css ?? "Loading..."}
                    disabled={css == null}
                    onChange={(e: any) => { setCss(e.target.value); setSaved(false); }}
                    onKeyDown={(e: any) => {
                        if (e.ctrlKey && e.key === "s") { e.preventDefault(); save(); }
                        // Tab indents instead of leaving the field
                        if (e.key === "Tab") {
                            e.preventDefault();
                            const el = e.target, { selectionStart: a, selectionEnd: b } = el;
                            setCss(el.value.slice(0, a) + "    " + el.value.slice(b));
                            setSaved(false);
                            requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + 4; });
                        }
                    }}
                />
            </Card>
        </UI.Page>
    );
}
