import definePlugin from "../../shared/definePlugin.ts";

// Medal's clip player seeks 5 seconds with Left and Right, goes to the previous and next clip with Shift+Left and
// Shift+Right, and changes the volume with Up and Down. This listens before Medal does (it starts first, on the
// window, in the capture phase): Left and Right seek by the chosen step, and Up and Down are handed to Medal as
// Shift+Left and Shift+Right, so they switch clips.

/** Where Medal plays a clip: the library's preview and the feed's theater */
const PLAYERS = '[data-testid="preview-modal"], [data-testid="clip-theater-dialog"]';
/** Marks the Shift+Left and Shift+Right we send on for Up and Down, so we let them through */
const FORWARDED = Symbol("ArrowSeek");

let listener: ((e: KeyboardEvent) => void) | undefined;
let onChoose: ((e: Event) => void) | undefined;

/** The open player (the top one), if any */
function openPlayer(): Element | undefined {
    const players = document.querySelectorAll(PLAYERS);
    return players[players.length - 1];
}

const isField = (target: EventTarget | null): target is HTMLElement =>
    target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * Text fields the user picked: clicked into, tabbed to or typed in. When a clip opens, Medal puts the cursor in its
 * title box by itself; until the user picks that box, the arrows still seek.
 */
let chosen = new WeakSet<Element>();

/** Typing in a field (the clip's title, a search box) keeps the arrows for the text cursor */
const typing = (target: EventTarget | null) => isField(target) && (!target.closest(PLAYERS) || chosen.has(target));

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
            description: "Up goes to the previous clip and Down to the next, as Shift+Left and Shift+Right do (instead of the volume)",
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
                const forwarded = new KeyboardEvent(e.type, { key: code, code, keyCode: code === "ArrowLeft" ? 37 : 39, shiftKey: true, bubbles: true, cancelable: true, composed: true });
                (forwarded as any)[FORWARDED] = true;
                (e.target ?? window).dispatchEvent(forwarded);
            }
        };
        onChoose = (e: Event) => {
            if (e.type === "pointerdown") {
                const field = e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable]");
                if (field) chosen.add(field);
            } else if ((e as KeyboardEvent).key === "Tab" || ((e as KeyboardEvent).key.length === 1 && isField(e.target))) {
                setTimeout(() => { if (isField(document.activeElement)) chosen.add(document.activeElement); });
            }
        };
        window.addEventListener("pointerdown", onChoose, true);
        window.addEventListener("keydown", onChoose, true);
        window.addEventListener("keydown", listener, true);
        window.addEventListener("keyup", listener, true);
    },
    stop() {
        if (onChoose) {
            window.removeEventListener("pointerdown", onChoose, true);
            window.removeEventListener("keydown", onChoose, true);
            onChoose = undefined;
        }
        chosen = new WeakSet();
        if (!listener) return;
        window.removeEventListener("keydown", listener, true);
        window.removeEventListener("keyup", listener, true);
        listener = undefined;
    },
});
