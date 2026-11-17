import definePlugin from "../../shared/definePlugin.ts";

const QUICK_CSS = "\0quickcss";
const styles = new Map<string, HTMLStyleElement>();
const listeners = new Set<() => void>();
let active = false;
let hooked = false;

function styleFor(id: string) {
    let el = styles.get(id);
    if (!el) {
        el = document.createElement("style");
        el.dataset.medalmodTheme = id === QUICK_CSS ? "quickcss" : id;
        styles.set(id, el);
    }
    // re-appending moves it last, so QuickCSS keeps overriding themes
    const attach = (el: HTMLStyleElement) => document.head.append(el);
    // we start before Medal's HTML is parsed; anything appended that early gets dropped
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => attach(el!), { once: true });
    else attach(el);
    return el;
}

async function reloadThemes() {
    if (!active) return;
    const files = await MedalModNative.listThemes();
    const enabled = MedalMod.settings.enabledThemes.filter(f => files.includes(f));
    for (const [id, el] of styles) {
        if (id !== QUICK_CSS && !enabled.includes(id)) {
            el.remove();
            styles.delete(id);
        }
    }
    for (const file of enabled) styleFor(file).textContent = await MedalModNative.getTheme(file);
    styleFor(QUICK_CSS);
    listeners.forEach(l => l());
}

export default definePlugin({
    name: "Themes",
    description: "Applies the themes you enable (MedalMod > Themes) and your QuickCSS, reloading live when the files change",
    // the Themes page is the on/off switch for each theme, so the plugin itself is always on
    required: true,
    start() {
        if (!hooked) {
            hooked = true;
            MedalModNative.onQuickCssChange(css => { if (active) styleFor(QUICK_CSS).textContent = css; });
            MedalModNative.onThemesChange(reloadThemes);
        }
        active = true;
        MedalModNative.getQuickCss().then(css => { styleFor(QUICK_CSS).textContent = css; });
        reloadThemes();
    },
    stop() {
        active = false;
        for (const el of styles.values()) el.remove();
        styles.clear();
    },
    reloadThemes,
    /** Called whenever the themes folder changes; returns an unsubscribe function */
    onThemesChange(listener: () => void) {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    },
});
