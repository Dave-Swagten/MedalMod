import definePlugin from "../../shared/definePlugin.ts";

// Medal plays clips from the copy on your PC when it has one, which works offline. Clips that only live on Medal's
// servers (posts, clips from other devices, clips you deleted locally) stream instead, and offline they load forever.
// This notices that and says so on the player, so you know it's not going to start.

const PLAYERS = '[data-testid="preview-modal"], [data-testid="clip-theater-dialog"]';
/** How long a streamed clip may load before we check whether Medal's servers are reachable */
const PATIENCE_MS = 5000;
const NOTICE = "medalmod-offline-notice";

let timer: ReturnType<typeof setInterval> | undefined;
/** When each streamed source started loading */
const since = new Map<string, number>();
let reachable: { at: number; ok: boolean; } | undefined;
let checking = false;

/** Whether medal.tv answers at all; cached for 30 seconds */
async function online() {
    if (!navigator.onLine) return false;
    if (reachable && Date.now() - reachable.at < 30_000) return reachable.ok;
    const ok = await fetch("https://medal.tv/favicon.ico", { mode: "no-cors", cache: "no-store", signal: AbortSignal.timeout(4000) })
        .then(() => true, () => false);
    reachable = { at: Date.now(), ok };
    return ok;
}

function notice(video: HTMLVideoElement) {
    const host = video.parentElement;
    if (!host || host.querySelector(`.${NOTICE}`)) return;
    const box = document.createElement("div");
    box.className = NOTICE;
    Object.assign(box.style, {
        position: "absolute", inset: "0", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
        gap: "6px", padding: "24px", textAlign: "center", background: "rgba(0,0,0,.72)", color: "#fff", zIndex: "5", pointerEvents: "none",
    });
    const title = document.createElement("strong");
    title.textContent = "This clip can't play offline";
    title.style.fontSize = "16px";
    const text = document.createElement("span");
    text.textContent = "It isn't saved on this PC, and Medal can't reach its servers to stream it. Clips saved on this PC still play.";
    Object.assign(text.style, { fontSize: "13px", opacity: ".8", maxWidth: "420px" });
    box.append(title, text);
    if (getComputedStyle(host).position === "static") host.style.position = "relative";
    host.append(box);
}

const clearNotices = () => document.querySelectorAll(`.${NOTICE}`).forEach(n => n.remove());

async function check() {
    const videos = Array.from(document.querySelectorAll(PLAYERS)).flatMap(p => Array.from(p.querySelectorAll("video")));
    const seen = new Set<string>();
    for (const video of videos) {
        const src = video.currentSrc;
        // local files play offline; a video that has data is playing
        if (!src || src.startsWith("file:") || video.readyState >= 2) {
            video.parentElement?.querySelector(`.${NOTICE}`)?.remove();
            continue;
        }
        seen.add(src);
        if (!since.has(src)) since.set(src, Date.now());
        if (Date.now() - since.get(src)! < PATIENCE_MS || checking) continue;
        checking = true;
        try {
            if (!await online()) notice(video);
        } finally {
            checking = false;
        }
    }
    for (const src of since.keys()) if (!seen.has(src)) since.delete(src);
}

export default definePlugin({
    name: "OfflinePlayback",
    description: "When you're offline, clips that aren't saved on your PC say they can't play instead of loading forever",
    start() {
        timer = setInterval(() => check().catch(() => { }), 1000);
        window.addEventListener("online", clearNotices);
    },
    stop() {
        clearInterval(timer);
        timer = undefined;
        window.removeEventListener("online", clearNotices);
        since.clear();
        clearNotices();
    },
});
