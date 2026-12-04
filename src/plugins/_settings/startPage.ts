// Settings › MedalMod › Overview › "Start Medal on": opens Medal on the page you pick instead of the one Medal picks.

import type { DropdownGroup } from "./ui.tsx";

/** The dropdown's value for "leave it to Medal" */
export const MEDAL_DEFAULT = "default";

/** Pages you can start on, as the dropdown shows them */
export const START_PAGES: DropdownGroup[] = [
    {
        options: [
            { value: MEDAL_DEFAULT, label: "Medal's default" },
            { value: "/home", label: "Home" },
        ],
    },
    {
        label: "Library",
        options: [
            { value: "/library", label: "Clips" },
            { value: "/library/screenshots", label: "Screenshots" },
            { value: "/library/favorites", label: "Favorites" },
            { value: "/library/albums", label: "Albums" },
            { value: "/library/sessions", label: "Sessions" },
            { value: "/library/posts", label: "Posts" },
        ].map(o => ({ ...o, selectedLabel: `Library: ${o.label}` })),
    },
    {
        label: "Discover",
        options: [
            { value: "/games", label: "Games" },
            { value: "/quests", label: "Quests" },
            { value: "/social", label: "Social" },
        ],
    },
];

const isStartPage = (path: string) => path !== MEDAL_DEFAULT && START_PAGES.some(g => g.options.some(o => o.value === path));

/** Where Medal lands by itself when it starts; any other page means it (or you) went somewhere on purpose */
const LANDING = new Set(["/", "/home", "/library"]);
/** How long after start-up Medal may still send us back to its own page */
const SETTLE_MS = 15_000;

interface Router {
    state: { location: { pathname: string; }; };
    navigate(to: string, opts?: { replace?: boolean; }): unknown;
    subscribe(cb: (state: Router["state"]) => void): () => void;
}

async function router(): Promise<Router | undefined> {
    // Medal creates globalThis.dataRouter while its app starts, which can be after MedalMod's plugins start
    for (let i = 0; i < 300 && !(globalThis as any).dataRouter; i++) await new Promise(r => setTimeout(r, 100));
    return (globalThis as any).dataRouter?.promise;
}

/** Goes to the start page once Medal is up, and again if Medal lands on its own page in the first seconds */
export async function applyStartPage() {
    const target = MedalMod.settings.startPage;
    if (!target || !isStartPage(target)) return;
    const r = await router();
    if (!r) return;

    const steer = (path: string) => {
        if (path !== target && LANDING.has(path)) r.navigate(target, { replace: true });
    };
    steer(r.state.location.pathname);

    // until you click or press a key: after that, where Medal goes is up to you
    const unsubscribe = r.subscribe(state => steer(state.location.pathname));
    const done = () => {
        unsubscribe();
        clearTimeout(timer);
        window.removeEventListener("pointerdown", done, true);
        window.removeEventListener("keydown", done, true);
    };
    const timer = setTimeout(done, SETTLE_MS);
    window.addEventListener("pointerdown", done, true);
    window.addEventListener("keydown", done, true);
}
