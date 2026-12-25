import { DISCORD_URL } from "../../shared/constants.ts";
import { Card, openExternal, UI } from "./ui.tsx";

/** Makes one file with the logs that help, shows what's in it, and says where to post it */
export function ShareLogs() {
    const { useState } = MedalMod.React;
    const [text, setText] = useState(null as string | null);
    const [saved, setSaved] = useState(null as string | null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null as string | null);

    const run = async (work: () => Promise<void>) => {
        setBusy(true);
        setError(null);
        try {
            await work();
        } catch (e: any) {
            console.error("[MedalMod] Share logs failed", e);
            // Electron puts "Error invoking remote method '...': Error: " in front
            setError(String(e?.message ?? e).replace(/^Error invoking remote method '[^']*': (?:Error: )?/, ""));
        }
        setBusy(false);
    };
    const collect = () => run(async () => { setSaved(null); setText(await MedalModNative.createLogs()); });
    const show = () => run(async () => setSaved(await MedalModNative.showLogs()));

    return (
        <Card id="medalmod-share-logs" className="w-full">
            <div className="flex items-center gap-4">
                <span className="shrink-0 text-foreground-300"><UI.Icon shape="social-discord" size={24} /></span>
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                    <span className="text-sm font-bold text-foreground-0">Share logs</span>
                    <span className="text-sm text-foreground-300">
                        Something not working? Get one file with what helpers need, without your personal data, to post in #help on Discord.
                    </span>
                </div>
                <UI.Btn variant={text === null ? "brand" : "secondary"} size="md" className="shrink-0" disabled={busy} onClick={collect}>
                    {busy && text === null ? "Collecting…" : text === null ? "Collect logs" : "Collect again"}
                </UI.Btn>
            </div>
            {error && <span className="text-sm text-danger-400">Couldn't do that: {error}</span>}
            {text !== null && (
                <>
                    <span className="text-sm text-foreground-300">This is everything in the file. Read it through first: if something personal slipped by, edit the file before you post it.</span>
                    <pre
                        className="w-full overflow-auto rounded-lg border border-stroke-0/16 p-3 text-xs text-foreground-300"
                        style={{ maxHeight: 320, whiteSpace: "pre", fontFamily: "monospace", userSelect: "text", background: "rgba(0,0,0,.25)" }}
                    >
                        {text}
                    </pre>
                    <div className="flex items-center gap-3">
                        <UI.Btn variant="brand" size="md" disabled={busy} onClick={show}>Save and show the file</UI.Btn>
                        <UI.Btn variant="secondary" size="md" onClick={() => openExternal(DISCORD_URL)}>Open Discord</UI.Btn>
                        {saved && <span className="min-w-0 flex-1 text-sm text-foreground-300">Saved as {saved} in Downloads. Drop it in your post.</span>}
                    </div>
                </>
            )}
        </Card>
    );
}
