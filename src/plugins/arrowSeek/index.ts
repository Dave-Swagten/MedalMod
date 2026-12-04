import definePlugin from "../../shared/definePlugin.ts";

// Medal's clip player uses Left and Right to go to the previous and next clip, and does nothing with Up and Down.
// This listens before Medal does (it starts first, on the window, in the capture phase): Left and Right seek in the
// clip, and Up and Down are handed to Medal as Left and Right, so they switch clips.

/** Where Medal plays a clip: the library's preview and the feed's theater */
const PLAYERS = '[data-testid="preview-modal"], [data-testid="clip-theater-dialog"]';
/** Marks the Left and Right we send on for Up and Down, so we let them through */
const FORWARDED = Symbol("ArrowSeek");

let listener: ((e: KeyboardEvent) => void) | undefined;

/** The open player (the top one), if any */
function openPlayer(): Element | undefined {
    const players = document.querySelectorAll(PLAYERS);
    return players[players.length - 1];
}

/** Typing in a field (the clip's title, a search box) keeps the arrows for the text cursor */
const typing = (target: EventTarget | null) =>
    target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

export default definePlugin({
    name: "ArrowSeek",
    description: "Left and Right skip back and forward in the clip you're watching; Up and Down go to the previous and next clip",
    options: {
        seconds: {
            type: "select",
            label: "Skip by",
            description: "How far Left and Right skip",
            default: 5,
            choices: [1, 2, 5, 10, 15, 30].map(s => ({ label: s === 1 ? "1 second" : `${s} seconds`, value: s })),
        },
        switchClips: {
            type: "boolean",
            label: "Up and Down switch clips",
            description: "Up goes to the previous clip and Down to the next, as Left and Right did",
            default: true,
        },
    },
    start() {
        // the renderer gives plugins `this.settings`; definePlugin's types don't know about it
        const plugin = this as unknown as { settings: { seconds: number; switchClips: boolean; }; };
        listener = (e: KeyboardEvent) => {
            if ((e as any)[FORWARDED] || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || typing(e.target)) return;
            const player = openPlayer();
            if (!player) return;
            // screenshots have no video: Left and Right stay Medal's
            const video = player.querySelector("video");

            if ((e.code === "ArrowLeft" || e.code === "ArrowRight") && video) {
                e.preventDefault();
                e.stopImmediatePropagation();
                if (e.type !== "keydown" || !Number.isFinite(video.duration)) return;
                const step = Number(plugin.settings.seconds) || 5;
                const to = video.currentTime + (e.code === "ArrowRight" ? step : -step);
                video.currentTime = Math.min(Math.max(0, to), Math.max(0, video.duration - 0.05));
            } else if ((e.code === "ArrowUp" || e.code === "ArrowDown") && plugin.settings.switchClips) {
                e.preventDefault();
                e.stopImmediatePropagation();
                const code = e.code === "ArrowUp" ? "ArrowLeft" : "ArrowRight";
                const forwarded = new KeyboardEvent(e.type, { key: code, code, keyCode: code === "ArrowLeft" ? 37 : 39, bubbles: true, cancelable: true, composed: true });
                (forwarded as any)[FORWARDED] = true;
                (e.target ?? window).dispatchEvent(forwarded);
            }
        };
        window.addEventListener("keydown", listener, true);
        window.addEventListener("keyup", listener, true);
    },
    stop() {
        if (!listener) return;
        window.removeEventListener("keydown", listener, true);
        window.removeEventListener("keyup", listener, true);
        listener = undefined;
    },
});
