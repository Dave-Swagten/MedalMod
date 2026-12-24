import { clips as clipApi, type Clip } from "../../renderer/api.ts";
import { codeOf, findExport, getSettingsUI, loadChunk, loadChunkOf, type SettingsUI } from "../../renderer/medal.ts";
import definePlugin from "../../shared/definePlugin.ts";
import { applyFilter, folderName, gameCounts, HttpError, isMedalUrl, runQueue, yearCounts, type Filter } from "./logic.ts";

// How it works: the dialog picks the clips, then hands them to Medal's own download flow, the one the library's
// toolbar uses. Medal fetches fresh links and asks for the folder.

/** One file Medal asked to download (Medal's enqueueDownload item) */
interface DownloadItem {
    id: string;
    url: string;
    fileName: string;
    contentType?: string;
}

export interface JobStatus {
    /** Counts up with every download, so the window can tell a new one from the last */
    id: number;
    state: "running" | "done" | "cancelled";
    folder: string;
    total: number;
    done: number;
    skipped: number;
    failed: { id: string; name: string; error: string; }[];
    /** Downloading now, or waiting until `retryAt` (ms since 1970) to try again */
    active: { id: string; name: string; received: number; size: number; attempt: number; retryAt?: number; }[];
}

const SOURCE = "Library Toolbar";

// ---------------------------------------------------------------------------------------------
// Main process (only touched by native code)

/** The clips the dialog just handed to Medal; Medal's next matching download request is ours */
let expected: { ids: Set<string>; games: Record<string, string>; until: number; } | undefined;
let jobs = 0;
let job: (Omit<JobStatus, "active"> & { active: Map<string, JobStatus["active"][number]>; controller: AbortController; }) | undefined;

function snapshot(): JobStatus | null {
    if (!job) return null;
    const { controller: _, active, ...rest } = job;
    return { ...rest, failed: [...rest.failed], active: [...active.values()] };
}

// ---------------------------------------------------------------------------------------------
// Window

declare const MedalIPC: any;

let UI: SettingsUI;
const listeners = new Set<() => void>();
const changed = () => listeners.forEach(l => l());

/** Medal's own download helpers, the ones its library toolbar uses */
async function medalDownload() {
    // (the download dialog moved from useUploadProgress to video-preview-hover in Medal 2650, PremiumUpsellTooltip in 2652)
    const [intl, uploads] = await Promise.all([loadChunk("intl"), loadChunkOf("PremiumUpsellTooltip", "video-preview-hover", "useUploadProgress")]);
    const toItems = findExport(intl, "fileName:", "local_content_id", "metadata.remoteContent") as (clips: Clip[]) => any[];
    // the check toItems skips clips with (Medal 2651: a plain function, by its name); before, one with a flag
    const check = codeOf(toItems).match(/if\(!([\w$]+)\(\w+\)\)continue/)?.[1];
    const canDownload = Object.values(intl).find(v => typeof v === "function" && (v.name === check
        || /^function \w+\(e\)\{const t=\w+\.getLdFlag\(\w+,!1\)===!0;return \w+\(e\)&&!\(t&&\w+\(e\)\)\}$/.test(codeOf(v)))) as ((clip: Clip) => boolean) | undefined;
    return {
        /** Medal's own check of which clips the toolbar offers to download */
        canDownload: canDownload ?? (() => true),
        /** Clips to download items: game, date, user and title as the file name, the clip's links */
        toItems,
        /** Asks for a folder, gets fresh links and starts the download */
        download: findExport(intl, "choose-download-folder", "enqueueDownload") as (items: any[], o: { watermark: boolean; from: string; }) => Promise<boolean>,
        /** Medal's download dialog: watermark or not, Premium, ads */
        openDialog: findExport(uploads, "dispatchEvent(new CustomEvent(", "detail:{items:") as (items: any[], from: string) => void,
    };
}

/** A game's art from Medal: a square icon and a portrait cover, as on Medal's Games page */
export interface GameArt {
    icon?: string;
    cover?: string;
}

interface Library {
    clips: Clip[];
    names: Record<string, string>;
    art: Record<string, GameArt>;
}

let library: Promise<Library> | undefined;

async function loadLibrary(): Promise<Library> {
    const [cloud, medal] = await Promise.all([clipApi.all({ remoteContentId: true }), medalDownload()]);
    const clips = cloud.filter(c => c.metadata?.remoteContent && medal.canDownload(c));
    const names: Record<string, string> = {};
    const art: Record<string, GameArt> = {};
    for (const c of clips) {
        const id = c.category_id ?? "";
        // uploaded clips carry their game from Medal's servers, art included
        const category = c.metadata.remoteContent?.category;
        if (category && !art[id]?.cover) art[id] = { icon: category.icon ?? art[id]?.icon, cover: category.categoryThumbnail ?? art[id]?.cover };
        if (id in names) continue;
        names[id] = (await clipApi.gameName(c)) ?? (id ? "Unknown game" : "No game");
    }
    return { clips, names, art };
}

/** Bytes of a clip as Medal recorded it; the download can differ a little (e.g. with a watermark) */
const clipSize = (c: Clip) => Number(c.metadata?.contentSize ?? c.metadata?.remoteContent?.contentSize) || 0;

export function formatBytes(bytes: number) {
    if (bytes < 1024 ** 2) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    if (bytes < 1024 ** 3) return `${Math.round(bytes / 1024 ** 2)} MB`;
    return `${(bytes / 1024 ** 3).toFixed(bytes < 10 * 1024 ** 3 ? 1 : 0)} GB`;
}

export default definePlugin({
    name: "BulkDownload",
    description: "Download lots of clips at once from your library, by year and game, retrying the ones that fail",
    enabledByDefault: true,
    options: {
        watermarkDialog: {
            type: "boolean",
            label: "Ask about the watermark",
            description: "Shows Medal's download dialog first, where you can decide wether or not you want the videos with a watermark. Off: downloads the normal version straight away",
            default: false,
        },
        folderPerGame: {
            type: "boolean",
            label: "One folder per game",
            description: "Puts each game's clips in a folder named after the game, inside the folder you pick",
            default: false,
        },
        skipExisting: {
            type: "boolean",
            label: "Skip clips already downloaded",
            description: "Leaves files of the same name alone, so running it again only gets what's missing. Off: saves a second copy, like Medal does",
            default: true,
        },
        parallel: {
            type: "number",
            label: "Downloads at once",
            default: 3,
            min: 1,
            max: 6,
            step: 1,
        },
        attempts: {
            type: "number",
            label: "Tries per clip",
            description: "A clip that keeps failing (no connection, Medal's servers busy) is tried this many times, waiting longer each time",
            default: 5,
            min: 1,
            max: 10,
            step: 1,
        },
    },
    patches: [
        {
            // a "Bulk download" entry at the end of the library sidebar's "More" list
            find: '"library-left-bar"',
            group: true,
            replacement: [
                {
                    match: /\](?=,\i=\[\{id:"primary",label:)/,
                    replace: ',{kind:"medalmod-bulk-download",icon:"download",label:"Bulk download"}]',
                },
                {
                    match: /(\i)\.kind==="browse"\?\(0,(\i)\.jsx\)\((\i),\{item:\1,onClick:\i\},(\i)\(\1\)\):/,
                    replace: '$1.kind==="medalmod-bulk-download"?(0,$2.jsx)($self.SidebarItem,{Item:$3,item:$1},$4($1)):$&',
                },
            ],
        },
    ],

    native: {
        start() {
            const { ipcMain } = require("electron") as typeof import("electron");
            const native = this;
            const handle = ipcMain.handle.bind(ipcMain);
            ipcMain.handle = (channel, listener) => {
                if (channel === "contents:enqueueDownload") {
                    const medals = listener;
                    listener = (event, items: DownloadItem[], options?: { destinationFolder?: string; }) => {
                        const mine = expected && Date.now() < expected.until && options?.destinationFolder && items?.length
                            && items.every(i => expected!.ids.has(i.id));
                        if (!mine) return medals(event, items, options);
                        const { games } = expected!;
                        expected = undefined;
                        void (native as any).run(items, options!.destinationFolder!, games);
                        return undefined;
                    };
                }
                return handle(channel, listener);
            };
        },

        /** The next download Medal starts with exactly these clips is ours; games is clip id → game name */
        expect(ids: string[], games: Record<string, string>) {
            expected = { ids: new Set(ids), games, until: Date.now() + 15 * 60_000 };
        },

        status: snapshot,

        cancel() {
            if (job?.state !== "running") return;
            job.state = "cancelled";
            job.controller.abort();
        },

        openFolder() {
            if (job) void (require("electron") as typeof import("electron")).shell.openPath(job.folder);
        },

        async run(items: DownloadItem[], folder: string, games: Record<string, string>) {
            const fs = require("fs") as typeof import("fs");
            const path = require("path") as typeof import("path");
            const { Readable, Transform } = require("stream") as typeof import("stream");
            const { pipeline } = require("stream/promises") as typeof import("stream/promises");
            const settings = (this as any).settings as { folderPerGame: boolean; skipExisting: boolean; parallel: number; attempts: number; };

            job?.controller.abort();
            const controller = new AbortController();
            const current = job = { id: ++jobs, state: "running" as JobStatus["state"], folder, total: items.length, done: 0, skipped: 0, failed: [] as JobStatus["failed"], active: new Map<string, JobStatus["active"][number]>(), controller };
            const { signal } = controller;
            const taken = new Set<string>();

            const exists = (file: string) => fs.promises.access(file).then(() => true, () => false);

            // where each file goes, decided once so retries reuse it
            const targets = new Map<string, string | null>();
            async function target(item: DownloadItem) {
                if (targets.has(item.id)) return targets.get(item.id)!;
                const dir = settings.folderPerGame ? path.join(folder, folderName(games[item.id] ?? "")) : folder;
                const name = path.basename(item.fileName || item.id);
                let file: string | null = path.join(dir, name);
                if (await exists(file) && settings.skipExisting) file = null;
                else {
                    const ext = path.extname(name), stem = name.slice(0, name.length - ext.length) || "clip";
                    for (let n = 1; taken.has(file!.toLowerCase()) || await exists(file!); n++) file = path.join(dir, `${stem} (${n})${ext}`);
                    taken.add(file!.toLowerCase());
                }
                targets.set(item.id, file);
                return file;
            }

            async function download(item: DownloadItem, attempt: number): Promise<"done" | "skipped"> {
                const file = await target(item);
                if (!file) return "skipped";
                if (!isMedalUrl(item.url)) throw Object.assign(new HttpError(400), { message: "Not a medal.tv link" });
                const entry: JobStatus["active"][number] = { id: item.id, name: path.basename(file), received: 0, size: 0, attempt };
                current.active.set(item.id, entry);
                const part = `${file}.part`;
                try {
                    const res = await fetch(item.url, { signal });
                    if (!res.ok || !res.body) throw new HttpError(res.status);
                    entry.size = Number(res.headers.get("content-length")) || 0;
                    await fs.promises.mkdir(path.dirname(file), { recursive: true });
                    const count = new Transform({
                        transform(chunk: Buffer, _, done) {
                            entry.received += chunk.length;
                            done(null, chunk);
                        },
                    });
                    await pipeline(Readable.fromWeb(res.body as any), count, fs.createWriteStream(part), { signal });
                    if (entry.size && entry.received !== entry.size) throw new Error(`Got ${entry.received} of ${entry.size} bytes`);
                    await fs.promises.rename(part, file);
                    return "done";
                } catch (e) {
                    await fs.promises.rm(part, { force: true }).catch(() => { });
                    throw e;
                } finally {
                    current.active.delete(item.id);
                }
            }

            console.log(`[MedalMod] BulkDownload: ${items.length} files to ${folder}`);
            await runQueue(items, {
                parallel: Math.max(1, Math.min(6, settings.parallel || 3)),
                attempts: Math.max(1, Math.min(10, settings.attempts || 5)),
                signal,
                work: download,
                onRetry(item, attempt, error, delayMs) {
                    console.warn(`[MedalMod] BulkDownload: ${item.fileName} failed (${error}), try ${attempt} in ${Math.round(delayMs / 1000)} s`);
                    // stays in the list while it waits, so the download doesn't look stuck
                    const file = targets.get(item.id);
                    current.active.set(item.id, { id: item.id, name: path.basename(file ?? item.fileName), received: 0, size: 0, attempt, retryAt: Date.now() + delayMs });
                },
                onDone(item, result) {
                    if (result === "done") current.done++;
                    else if (result === "skipped") current.skipped++;
                    else {
                        current.failed.push({ id: item.id, name: item.fileName, error: String((result.error as Error)?.message ?? result.error) });
                        console.error(`[MedalMod] BulkDownload: gave up on ${item.fileName}`, result.error);
                    }
                },
            });
            if (current.state === "running") current.state = "done";
            console.log(`[MedalMod] BulkDownload: ${current.done} downloaded, ${current.skipped} skipped, ${current.failed.length} failed`);
        },
    },

    /** Stays open while Medal's dialog and folder picker are up, then shows the progress */
    open: false,
    /** Clip ids handed to Medal that haven't started downloading yet */
    waiting: false,

    setOpen(open: boolean) {
        this.open = open;
        changed();
    },

    /** Hands clips to Medal's download flow, which then hands the download back to us */
    async download(clips: Clip[]) {
        if (!clips.length) return;
        const medal = await medalDownload();
        const { names } = await library!;
        const items = medal.toItems(clips);
        if (!items.length) throw new Error("Medal has no download links for these clips");
        await this.native.expect(items.map((i: any) => i.id), Object.fromEntries(clips.map(c => [c.local_content_id, names[c.category_id ?? ""] ?? ""])));
        const before = (await this.native.status())?.id;
        this.waiting = true;
        this.setOpen(false);
        // Medal's dialog only matters for videos (screenshots have no watermark); its free choice is the normal version
        if ((this as any).settings.watermarkDialog && items.some((i: any) => i.contentType === "video")) medal.openDialog(items, SOURCE);
        else await medal.download(items, { watermark: false, from: SOURCE });
        // reopen with the progress once the user has picked a folder in Medal's dialogs
        for (const until = Date.now() + 15 * 60_000; this.waiting && Date.now() < until;) {
            await new Promise(r => setTimeout(r, 500));
            const status: JobStatus | null = await this.native.status();
            if (status && status.id !== before) {
                this.waiting = false;
                this.setOpen(true);
            }
        }
        this.waiting = false;
    },

    SidebarItem({ Item, item }: { Item: any; item: any; }) {
        // never break Medal's library
        if (!MedalMod.React) return null;
        const self = MedalMod.plugins.BulkDownload as any;
        const [, rerender] = MedalMod.React.useReducer((x: number) => x + 1, 0);
        MedalMod.React.useEffect(() => { listeners.add(rerender); return () => { listeners.delete(rerender); }; }, []);
        const open = async () => {
            UI ??= await getSettingsUI();
            self.waiting = false;
            self.setOpen(true);
        };
        return <>
            <Item item={item} onClick={open} />
            {self.open && UI && <BulkDownloadDialog plugin={self} onClose={() => self.setOpen(false)} />}
        </>;
    },
});

// ---------------------------------------------------------------------------------------------
// Dialog
//
// Medal's CSS only has the Tailwind classes Medal itself uses, so layout Medal has no class for is inline.

const BRAND = "var(--color-brand-primary-400)";
const tint = (pct: number) => `color-mix(in srgb, ${BRAND} ${pct}%, transparent)`;

function useLibrary() {
    const { useState, useEffect } = MedalMod.React;
    const [lib, setLib] = useState(null as Library | null);
    const [error, setError] = useState(null as string | null);
    useEffect(() => {
        library ??= loadLibrary();
        library.then(setLib, e => { library = undefined; setError(String(e?.message ?? e)); });
    }, []);
    return { lib, error };
}

function BulkDownloadDialog({ plugin, onClose }: { plugin: any; onClose(): void; }) {
    const { useState, useEffect } = MedalMod.React;
    const [status, setStatus] = useState(null as JobStatus | null);
    const [showPicker, setShowPicker] = useState(false);
    const { lib, error } = useLibrary();

    useEffect(() => {
        let stop = false;
        const poll = async () => {
            if (stop) return;
            setStatus(await plugin.native.status());
            setTimeout(poll, 500);
        };
        void poll();
        return () => { stop = true; };
    }, []);

    const progress = status && !showPicker;
    return (
        <UI.Dialog open onOpenChange={(open: boolean) => { if (!open) onClose(); }}>
            <UI.DialogContent style={{ maxWidth: 780, width: "calc(100vw - 64px)" }}>
                <div className="flex flex-col items-center gap-2 text-center" style={{ paddingInline: 32 }}>
                    <span className="flex items-center justify-center rounded-lg text-brand-primary-400"
                        style={{ width: 44, height: 44, background: tint(16) }}>
                        <UI.Icon shape="download" size={24} />
                    </span>
                    <UI.DialogTitle className="m-0 text-xl">Bulk download</UI.DialogTitle>
                    <UI.DialogDescription>
                        {progress ? "Your clips download in the background, so you can close this." : "Pick the years and games, then choose a folder."}
                    </UI.DialogDescription>
                </div>
                {error
                    ? <UI.EmptyState compact icon={<UI.Icon shape="warning" />} header="Couldn't load your clips" subtext={error} />
                    : progress
                        ? <Progress status={status} lib={lib} plugin={plugin} onNew={() => setShowPicker(true)} onClose={onClose} />
                        : <Picker lib={lib} plugin={plugin} onClose={onClose} busy={status?.state === "running"} />}
            </UI.DialogContent>
        </UI.Dialog>
    );
}

/** A game's square icon, or its first letter when Medal has no art for it */
function GameIcon({ name, art, size = 28, ring }: { name: string; art?: GameArt; size?: number; ring?: boolean; }) {
    const [broken, setBroken] = MedalMod.React.useState(false);
    const style = {
        width: size, height: size, borderRadius: Math.round(size / 4), flexShrink: 0, objectFit: "cover" as const,
        boxShadow: ring ? "0 0 0 2px var(--color-neutral-900, #111)" : undefined,
    };
    const src = art?.icon ?? art?.cover;
    if (src && !broken) return <img src={src} alt="" loading="lazy" draggable={false} style={style} onError={() => setBroken(true)} />;
    return (
        <span className="flex items-center justify-center font-bold text-foreground-0"
            style={{ ...style, fontSize: size * 0.45, background: `linear-gradient(135deg, ${tint(55)}, ${tint(15)})` }}>
            {name.trim()[0]?.toUpperCase() ?? "?"}
        </span>
    );
}

/** A game's cover with its name and clip count; ticked when picked, greyed out when not */
function GameCard({ name, count, art, picked, onClick }: { name: string; count: number; art?: GameArt; picked: boolean; onClick(): void; }) {
    const [broken, setBroken] = MedalMod.React.useState(false);
    const [hover, setHover] = MedalMod.React.useState(false);
    const cover = !broken && art?.cover;
    return (
        <button type="button" onClick={onClick} title={name} aria-pressed={picked}
            onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
            className="bg-third-layer"
            style={{
                position: "relative", width: "100%", aspectRatio: "0.72", minHeight: 150, borderRadius: 10, overflow: "hidden", padding: 0, border: "none", cursor: "pointer",
                outline: picked ? `2px solid ${BRAND}` : "2px solid transparent", outlineOffset: -2,
                transform: hover ? "translateY(-2px)" : "none", transition: "transform 120ms ease, outline-color 120ms ease",
            }}>
            {cover
                ? <img src={cover} alt="" loading="lazy" draggable={false} onError={() => setBroken(true)}
                    style={{
                        position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover",
                        filter: picked ? "none" : "grayscale(1) brightness(0.45)", transition: "filter 150ms ease",
                    }} />
                : <span style={{
                    position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center",
                    background: `linear-gradient(160deg, ${tint(picked ? 35 : 8)}, transparent)`, opacity: picked ? 1 : 0.5,
                }}><GameIcon name={name} art={art} size={44} /></span>}
            <span style={{
                position: "absolute", insetInline: 0, bottom: 0, padding: "28px 8px 7px", textAlign: "left",
                background: "linear-gradient(to top, rgba(0,0,0,0.92), rgba(0,0,0,0.6) 55%, transparent)",
                display: "flex", flexDirection: "column", gap: 1,
            }}>
                <span className="text-foreground-0" style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.2, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", opacity: picked ? 1 : 0.6 }}>{name}</span>
                <span style={{ fontSize: 11, color: "rgba(255,255,255,0.65)" }}>{count} {count === 1 ? "clip" : "clips"}</span>
            </span>
            <span style={{
                position: "absolute", top: 6, right: 6, width: 22, height: 22, borderRadius: 999,
                display: "flex", alignItems: "center", justifyContent: "center",
                background: picked ? BRAND : "rgba(0,0,0,0.55)", color: picked ? "#000" : "rgba(255,255,255,0.7)",
                border: picked ? "none" : "1.5px solid rgba(255,255,255,0.45)", transition: "background 120ms ease",
            }}>
                {picked && <UI.Icon shape="check" size={14} />}
            </span>
        </button>
    );
}

function Chip({ selected, onClick, children }: { selected: boolean; onClick(): void; children?: any; }) {
    return (
        <button type="button" onClick={onClick}
            className={`rounded-full text-sm font-medium transition-colors ${selected ? "text-foreground-0" : "text-foreground-300 hover:text-foreground-0"}`}
            style={{
                padding: "6px 14px", display: "inline-flex", alignItems: "center", gap: 6,
                border: `1px solid ${selected ? BRAND : "rgba(255,255,255,0.1)"}`,
                background: selected ? tint(18) : "rgba(255,255,255,0.03)",
            }}>
            {children}
        </button>
    );
}

function Toggle({ icon, title, description, checked, onCheckedChange }: { icon: string; title: string; description: string; checked: boolean; onCheckedChange(v: boolean): void; }) {
    return (
        <label className="flex cursor-pointer items-center gap-3 rounded-lg bg-third-layer" style={{ padding: "12px 14px" }}>
            <span className="text-foreground-300"><UI.Icon shape={icon} size={20} /></span>
            <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-sm font-medium text-foreground-0">{title}</span>
                <span className="text-xs text-foreground-500">{description}</span>
            </span>
            <UI.Switch checked={checked} onCheckedChange={onCheckedChange} />
        </label>
    );
}

function SectionTitle({ children, right }: { children?: any; right?: any; }) {
    return (
        <div className="flex items-center justify-between gap-3">
            <span className="text-xs font-semibold tracking-wider text-foreground-500 uppercase">{children}</span>
            {right}
        </div>
    );
}

function Picker({ lib, plugin, onClose, busy }: { lib: Library | null; plugin: any; onClose(): void; busy: boolean; }) {
    const { useState, useMemo } = MedalMod.React;
    const [filter, setFilter] = useState({ years: [], excludedGames: [] } as Filter);
    const [search, setSearch] = useState("");
    const [, rerender] = MedalMod.React.useReducer((x: number) => x + 1, 0);
    const [starting, setStarting] = useState(false);
    const [error, setError] = useState(null as string | null);

    const years: ReturnType<typeof yearCounts> = useMemo(() => lib ? yearCounts(lib.clips) : [], [lib]);
    // games and their counts follow the years picked, so "this year" only lists games played this year
    const inYears: Clip[] = useMemo(() => lib ? applyFilter(lib.clips, { years: filter.years, excludedGames: [] }) : [], [lib, filter.years]);
    const games: ReturnType<typeof gameCounts> = useMemo(() => lib ? gameCounts(inYears, lib.names) : [], [inYears]);
    const picked: Clip[] = useMemo(() => applyFilter(inYears, { years: [], excludedGames: filter.excludedGames }), [inYears, filter.excludedGames]);
    const bytes: number = useMemo(() => picked.reduce((sum, c) => sum + clipSize(c), 0), [picked]);

    if (!lib) {
        return (
            <div className="flex flex-col items-center gap-3 text-sm text-foreground-500" style={{ padding: "56px 0" }}>
                <span className="text-brand-primary-400"><UI.Icon shape="download" size={28} /></span>
                Loading your clips…
            </div>
        );
    }
    if (!lib.clips.length) return <UI.EmptyState compact icon={<UI.Icon shape="download" />} header="Nothing to download" subtext="Only clips in your Medal cloud can be downloaded, and you have none yet." />;

    const thisYear = new Date().getFullYear();
    const setYears = (y: number[]) => setFilter({ ...filter, years: y });
    const toggleYear = (y: number) => setYears(filter.years.includes(y) ? filter.years.filter((x: number) => x !== y) : [...filter.years, y].sort((a, b) => b - a));
    const excluded = new Set(filter.excludedGames);
    const toggleGame = (id: string) => setFilter({ ...filter, excludedGames: excluded.has(id) ? filter.excludedGames.filter((g: string) => g !== id) : [...filter.excludedGames, id] });
    const shown = games.filter(g => g.name.toLowerCase().includes(search.trim().toLowerCase()));
    const pickedGames = games.filter(g => !excluded.has(g.id));
    const setting = (key: string) => ({
        checked: !!plugin.settings[key],
        onCheckedChange: (v: boolean) => { plugin.settings[key] = v; rerender(); },
    });
    const yearsLabel = !filter.years.length ? "all years" : filter.years.length === 1 ? String(filter.years[0]) : `${filter.years.length} years`;

    const go = async () => {
        setStarting(true);
        setError(null);
        try {
            await plugin.download(picked);
        } catch (e: any) {
            setError(String(e?.message ?? e));
        } finally {
            setStarting(false);
        }
    };

    return <>
        {/* what's picked, at a glance */}
        <div className="flex items-center gap-4 rounded-lg" style={{ padding: "14px 16px", background: `linear-gradient(110deg, ${tint(22)}, ${tint(4)} 60%, transparent)`, border: `1px solid ${tint(25)}` }}>
            <div className="flex flex-col" style={{ minWidth: 0, flex: 1 }}>
                <span className="text-foreground-0" style={{ fontSize: 26, fontWeight: 800, lineHeight: 1.1 }}>
                    {picked.length.toLocaleString()} <span style={{ fontSize: 15, fontWeight: 600 }}>{picked.length === 1 ? "clip" : "clips"}</span>
                </span>
                <span className="text-sm text-foreground-300">
                    {pickedGames.length} {pickedGames.length === 1 ? "game" : "games"} · {yearsLabel}{bytes > 0 && <> · about {formatBytes(bytes)}</>}
                </span>
            </div>
            <div className="flex items-center" style={{ gap: 6 }}>
                {pickedGames.slice(0, 4).map(g => <GameIcon key={g.id} name={g.name} art={lib.art[g.id]} size={32} />)}
                {pickedGames.length > 4 && (
                    <span className="flex items-center justify-center bg-third-layer text-xs font-bold text-foreground-300"
                        style={{ height: 32, minWidth: 32, padding: "0 8px", borderRadius: 8 }}>
                        +{pickedGames.length - 4}
                    </span>
                )}
            </div>
        </div>

        <div className="flex flex-col gap-2">
            <SectionTitle>Years</SectionTitle>
            <div className="flex flex-wrap gap-2">
                <Chip selected={!filter.years.length} onClick={() => setYears([])}>All years</Chip>
                {years.some(y => y.year === thisYear) && (
                    <Chip selected={filter.years.length === 1 && filter.years[0] === thisYear} onClick={() => setYears([thisYear])}>
                        <UI.Icon shape="clock-filled" size={14} />This year
                    </Chip>
                )}
                <span style={{ width: 1, alignSelf: "stretch", margin: "4px 2px", background: "rgba(255,255,255,0.1)" }} />
                {years.map(({ year, count }) => (
                    <Chip key={year} selected={filter.years.includes(year)} onClick={() => toggleYear(year)}>
                        {year}<span className="text-foreground-500" style={{ fontSize: 12 }}>{count}</span>
                    </Chip>
                ))}
            </div>
        </div>

        <div className="flex flex-col gap-2">
            <SectionTitle right={
                <div className="flex items-center gap-1">
                    <UI.Btn variant="ghost" size="xs" onClick={() => setFilter({ ...filter, excludedGames: [] })}>Select all</UI.Btn>
                    <UI.Btn variant="ghost" size="xs" onClick={() => setFilter({ ...filter, excludedGames: games.map(g => g.id) })}>Clear</UI.Btn>
                </div>
            }>
                Games · {pickedGames.length} of {games.length}
            </SectionTitle>
            {games.length > 10 && <UI.SearchInput input={search} onChange={(e: any) => setSearch(e.target.value)} placeholder="Find a game" onSubmit={() => { }} />}
            {/* the scroll box wraps the grid: a grid with a max height squeezes its rows, and the covers overlap */}
            <div style={{ maxHeight: 340, overflowY: "auto", padding: 2, paddingRight: 8 }}>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))", gridAutoRows: "auto", gap: 12 }}>
                    {shown.map(g => <GameCard key={g.id} name={g.name} count={g.count} art={lib.art[g.id]} picked={!excluded.has(g.id)} onClick={() => toggleGame(g.id)} />)}
                </div>
            </div>
            {!shown.length && <span className="text-sm text-foreground-500" style={{ padding: "8px 2px" }}>No game matches “{search}”</span>}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
            <Toggle icon="game-filled" title="One folder per game" description="Each game gets its own folder" {...setting("folderPerGame")} />
            <Toggle icon="refresh" title="Skip what's already there" description="Run it again to get only what's missing" {...setting("skipExisting")} />
        </div>

        {error && <span className="text-sm text-danger-500">{error}</span>}

        <UI.DialogFooter>
            <span className="text-xs text-foreground-500" style={{ marginRight: "auto", alignSelf: "center", maxWidth: 300 }}>
                Only clips in your Medal cloud are listed; the rest are already on this PC.
            </span>
            <UI.Btn variant="secondary" size="md" onClick={onClose}>Cancel</UI.Btn>
            <UI.Btn variant="brand" size="md" disabled={!picked.length || starting || busy} onClick={go}>
                <UI.Icon shape="download" size={16} />
                {busy ? "A download is running" : `Download ${picked.length.toLocaleString()} ${picked.length === 1 ? "clip" : "clips"}`}
            </UI.Btn>
        </UI.DialogFooter>
    </>;
}

function Stat({ value, label, color }: { value: number; label: string; color: string; }) {
    return (
        <div className="flex flex-col rounded-lg bg-third-layer" style={{ padding: "10px 14px" }}>
            <span style={{ fontSize: 22, fontWeight: 800, color, lineHeight: 1.2 }}>{value.toLocaleString()}</span>
            <span className="text-xs text-foreground-500">{label}</span>
        </div>
    );
}

function Progress({ status, lib, plugin, onNew, onClose }: { status: JobStatus; lib: Library | null; plugin: any; onNew(): void; onClose(): void; }) {
    const finished = status.done + status.skipped + status.failed.length;
    const running = status.state === "running";
    // clips still downloading count for the part they have, so the bar keeps moving on the last big ones
    const partial = status.active.reduce((sum, a) => sum + (a.size && !a.retryAt ? Math.min(1, a.received / a.size) : 0), 0);
    const exact = status.total ? (finished + partial) / status.total * 100 : 0;
    const pct = running ? Math.min(99, Math.floor(exact)) : Math.floor(exact);
    const left = status.total - finished;
    const byId: Map<string, Clip> = MedalMod.React.useMemo(() => new Map((lib?.clips ?? []).map(c => [c.local_content_id, c])), [lib]);
    const gameOf = (id: string) => {
        const g = byId.get(id)?.category_id ?? "";
        return { name: lib?.names[g] ?? "", art: lib?.art[g] };
    };

    const retry = async () => {
        const ids = new Set(status.failed.map(f => f.id));
        const { clips } = await (library ??= loadLibrary());
        await plugin.download(clips.filter(c => ids.has(c.local_content_id)));
    };

    const headline = running ? (left && left <= status.active.length ? `Finishing the last ${left === 1 ? "clip" : `${left} clips`}` : "Downloading") : status.state === "cancelled" ? "Stopped" : status.failed.length ? "Finished, with some failures" : "All done";
    return <>
        <div className="flex flex-col gap-3 rounded-lg" style={{ padding: 16, background: `linear-gradient(110deg, ${tint(18)}, ${tint(3)} 70%, transparent)`, border: `1px solid ${tint(22)}` }}>
            <div className="flex items-end justify-between gap-3">
                <div className="flex flex-col">
                    <span className="text-sm font-medium text-foreground-300">{headline}</span>
                    <span className="text-foreground-0" style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.1 }}>{pct}%</span>
                </div>
                <span className="text-sm text-foreground-300">{finished.toLocaleString()} of {status.total.toLocaleString()}</span>
            </div>
            <div style={{ height: 8, borderRadius: 999, overflow: "hidden", background: "rgba(255,255,255,0.08)" }}>
                <div style={{
                    height: "100%", width: `${pct}%`, borderRadius: 999, transition: "width 400ms ease",
                    background: `linear-gradient(90deg, ${tint(70)}, ${BRAND})`,
                }} />
            </div>
            <span className="text-xs text-foreground-500" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{status.folder}</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 }}>
            <Stat value={status.done} label="Downloaded" color={BRAND} />
            <Stat value={status.skipped} label="Already there" color="var(--color-foreground-300, #bbb)" />
            <Stat value={status.failed.length} label="Failed" color={status.failed.length ? "var(--color-danger-500, #f43f5e)" : "var(--color-foreground-500, #777)"} />
        </div>

        {status.active.length > 0 && (
            <div className="flex flex-col gap-2">
                <SectionTitle>Now downloading</SectionTitle>
                {status.active.map(a => {
                    const g = gameOf(a.id);
                    const p = a.size ? Math.round(a.received / a.size * 100) : 0;
                    const waitS = a.retryAt ? Math.max(0, Math.ceil((a.retryAt - Date.now()) / 1000)) : 0;
                    return (
                        <div key={a.id} className="flex items-center gap-3 rounded-lg bg-third-layer" style={{ padding: "8px 12px" }}>
                            <GameIcon name={g.name || a.name} art={g.art} size={32} />
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                                <div className="flex items-center gap-2 text-xs">
                                    <span className="min-w-0 flex-1 truncate text-foreground-0">{a.name}</span>
                                    {a.attempt > 1 && <UI.Badge variant="warning">try {a.attempt}</UI.Badge>}
                                    {a.retryAt
                                        ? <span className="text-foreground-500">retrying in {waitS} s</span>
                                        : a.size > 0 && <span className="text-foreground-500">{p}%</span>}
                                </div>
                                <div style={{ height: 3, borderRadius: 999, overflow: "hidden", background: "rgba(255,255,255,0.08)" }}>
                                    <div style={{ height: "100%", width: `${p}%`, background: BRAND, transition: "width 300ms ease" }} />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        )}

        {!running && status.failed.length > 0 && (
            <div className="flex flex-col gap-2">
                <SectionTitle>Failed</SectionTitle>
                <div className="flex flex-col gap-1 overflow-y-auto" style={{ maxHeight: 150 }}>
                    {status.failed.map(f => {
                        const g = gameOf(f.id);
                        return (
                            <div key={f.id} className="flex items-center gap-3 text-xs" style={{ padding: "4px 2px" }}>
                                <GameIcon name={g.name || f.name} art={g.art} size={22} />
                                <span className="min-w-0 flex-1 truncate text-foreground-300">{f.name}</span>
                                <span className="shrink-0 text-danger-500">{f.error}</span>
                            </div>
                        );
                    })}
                </div>
            </div>
        )}

        <UI.DialogFooter>
            <UI.Btn variant="ghost" size="md" onClick={() => plugin.native.openFolder()} style={{ marginRight: "auto" }}>
                <UI.Icon shape="library-filled" size={16} />Open folder
            </UI.Btn>
            {running
                ? <UI.Btn variant="secondary" size="md" onClick={() => plugin.native.cancel()}>Stop</UI.Btn>
                : <>
                    {status.failed.length > 0 && <UI.Btn variant="secondary" size="md" onClick={retry}><UI.Icon shape="refresh" size={16} />Retry failed</UI.Btn>}
                    <UI.Btn variant="secondary" size="md" onClick={onNew}>New download</UI.Btn>
                </>}
            <UI.Btn variant="brand" size="md" onClick={onClose}>{running ? "Hide" : "Done"}</UI.Btn>
        </UI.DialogFooter>
    </>;
}
