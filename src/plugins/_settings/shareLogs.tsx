import { DISCORD_URL } from "../../shared/constants.ts";
import { problemsIn } from "../../shared/logProblems.ts";
import { Card, openExternal, UI } from "./ui.tsx";

/** How many problems the dialog lists; the file has them all */
const SHOWN = 3;

/** One numbered step: what to do, and its button (a check mark once it's done) */
function Step({ n, title, done, action, children }: { n: number; title: string; done?: boolean; action?: any; children?: any; }) {
    return (
        <div className="flex w-full gap-3">
            <span
                className="flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                style={done
                    ? { background: "var(--color-brand-primary-400)", color: "#000" }
                    : { background: "rgba(255,255,255,.1)", color: "var(--color-foreground-0)" }}
            >
                {done ? "✓" : n}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-2">
                <div className="flex items-center gap-4">
                    <span className="flex-1 text-sm font-bold text-foreground-0">{title}</span>
                    {action}
                </div>
                <div className="flex flex-col gap-2 text-sm text-foreground-300">{children}</div>
            </div>
        </div>
    );
}

function Problems({ list }: { list: string[]; }) {
    if (!list.length) {
        return <span className="text-sm text-foreground-300">No known problems in your last two runs. Your logs can still help, so describe what goes wrong in your post.</span>;
    }
    return (
        <div className="flex w-full flex-col gap-2 rounded-lg border p-3" style={{ borderColor: "var(--color-danger-400)" }}>
            <span className="flex items-center gap-2 text-sm font-bold" style={{ color: "var(--color-danger-400)" }}>
                <UI.Icon shape="warning-filled" size={16} />
                {list.length === 1 ? "1 problem found in your last two runs" : `${list.length} problems found in your last two runs`}
            </span>
            {list.slice(0, SHOWN).map(line => (
                <span key={line} className="text-xs text-foreground-300" style={{ fontFamily: "monospace", overflowWrap: "anywhere" }}>{line}</span>
            ))}
            {list.length > SHOWN && <span className="text-xs text-foreground-500">and {list.length - SHOWN} more in the file</span>}
        </div>
    );
}

/** What was found, the steps to share it, and what happens after */
function ShareDialog({ text, onClose }: { text: string; onClose(): void; }) {
    const { useState } = MedalMod.React;
    const [saved, setSaved] = useState(null as string | null);
    const [error, setError] = useState(null as string | null);
    const [opened, setOpened] = useState(false);
    const save = async () => {
        setError(null);
        try {
            setSaved(await MedalModNative.showLogs());
        } catch (e) {
            setError(message(e));
        }
    };
    return (
        <UI.Dialog open onOpenChange={(open: boolean) => { if (!open) onClose(); }}>
            <UI.DialogContent id="medalmod-share-logs-dialog" style={{ maxWidth: 720, width: "calc(100vw - 64px)" }}>
                <div className="flex flex-col items-center gap-1 text-center" style={{ paddingInline: 32 }}>
                    <UI.DialogTitle className="m-0 text-xl">Share your logs</UI.DialogTitle>
                    <UI.DialogDescription>Nothing is sent by itself: you save one file and post it on Discord.</UI.DialogDescription>
                </div>
                <div className="flex w-full flex-col gap-4 overflow-y-auto" style={{ maxHeight: "65vh" }}>
                    <Problems list={problemsIn(text)} />
                    <Step n={1} title="Read the file through">
                        <span>Names, accounts and addresses were taken out, but something could slip by. If you see anything personal, remove it from the saved file before you post it.</span>
                        <pre
                            className="w-full overflow-auto rounded-lg border border-stroke-0/16 p-3 text-xs text-foreground-300"
                            style={{ height: 116, margin: 0, whiteSpace: "pre", fontFamily: "monospace", userSelect: "text", background: "rgba(0,0,0,.25)" }}
                        >
                            {text}
                        </pre>
                    </Step>
                    <Step n={2} title="Save it" done={!!saved} action={<UI.Btn variant={saved ? "secondary" : "brand"} size="sm" onClick={save}>{saved ? "Show it again" : "Save the file"}</UI.Btn>}>
                        {error ? <span className="text-danger-400">Couldn't save it: {error}</span>
                            : <span>{saved ? `Saved in your Downloads folder as ${saved}.` : "It goes in your Downloads folder, which opens."}</span>}
                    </Step>
                    <Step
                        n={3}
                        title="Post it in #help on Discord"
                        done={opened}
                        action={<UI.Btn variant={saved && !opened ? "brand" : "secondary"} size="sm" onClick={() => { openExternal(DISCORD_URL); setOpened(true); }}>Open Discord</UI.Btn>}
                    >
                        <span>Join the server if you haven't yet and start a new post in #help, with the problem as its title. Say what you did and what happened, pick the tags that fit, and drop the file in.</span>
                    </Step>
                    <div className="flex w-full flex-col gap-1 rounded-lg p-3 text-sm text-foreground-300" style={{ background: "rgba(255,255,255,.04)" }}>
                        <span className="font-bold text-foreground-0">What happens next</span>
                        <span>Replies come in your post, so keep an eye on it: you may be asked to try something and share new logs. Once it works, add the solved tag so others can find the fix.</span>
                    </div>
                </div>
                <UI.DialogFooter>
                    <UI.Btn variant="secondary" size="md" onClick={onClose}>Close</UI.Btn>
                </UI.DialogFooter>
            </UI.DialogContent>
        </UI.Dialog>
    );
}

/** An error without what Electron puts in front ("Error invoking remote method '...': Error: ") */
const message = (e: any) => String(e?.message ?? e).replace(/^Error invoking remote method '[^']*': (?:Error: )?/, "");

/** The card on the Overview page: collects the logs, then opens the dialog that says how to share them */
export function ShareLogs() {
    const { useState } = MedalMod.React;
    const [text, setText] = useState(null as string | null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null as string | null);
    const collect = async () => {
        setBusy(true);
        setError(null);
        try {
            setText(await MedalModNative.createLogs());
        } catch (e) {
            console.error("[MedalMod] Share logs failed", e);
            setError(message(e));
        }
        setBusy(false);
    };
    return (
        <Card id="medalmod-share-logs" className="w-full">
            <div className="flex items-center gap-4">
                <span className="shrink-0 text-foreground-300"><UI.Icon shape="social-discord" size={24} /></span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-sm font-bold text-foreground-0">Something not working?</span>
                    <span className="text-sm text-foreground-300">Get your logs in one file, without your personal data, and see how to get help with it on Discord.</span>
                    {error && <span className="text-sm text-danger-400">Couldn't collect your logs: {error}</span>}
                </div>
                <UI.Btn variant="brand" size="md" className="shrink-0" disabled={busy} onClick={collect}>{busy ? "Collecting…" : "Share logs"}</UI.Btn>
            </div>
            {text !== null && <ShareDialog text={text} onClose={() => setText(null)} />}
        </Card>
    );
}
