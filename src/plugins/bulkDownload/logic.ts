// The parts of BulkDownload that don't need Medal or Electron, so they can be tested on their own.

/** What the dialog needs of a clip */
export interface ClipInfo {
    local_content_id: string;
    category_id: string | null;
    /** Unix seconds */
    created_at: number;
}

export interface Filter {
    /** Years to keep; empty keeps every year */
    years: number[];
    /** Game ids to leave out; a clip without a game counts as "" */
    excludedGames: string[];
}

export const yearOf = (clip: ClipInfo) => new Date(clip.created_at * 1000).getFullYear();

/** Years that have clips, newest first, with how many each */
export function yearCounts(clips: ClipInfo[]) {
    const counts = new Map<number, number>();
    for (const c of clips) counts.set(yearOf(c), (counts.get(yearOf(c)) ?? 0) + 1);
    return [...counts].sort((a, b) => b[0] - a[0]).map(([year, count]) => ({ year, count }));
}

/** Games that have clips, most clips first then by name, with how many each */
export function gameCounts(clips: ClipInfo[], names: Record<string, string>) {
    const counts = new Map<string, number>();
    for (const c of clips) counts.set(c.category_id ?? "", (counts.get(c.category_id ?? "") ?? 0) + 1);
    return [...counts]
        .map(([id, count]) => ({ id, name: names[id] ?? (id ? "Unknown game" : "No game"), count }))
        .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export function applyFilter<T extends ClipInfo>(clips: T[], { years, excludedGames }: Filter) {
    const keepYears = new Set(years);
    const skipGames = new Set(excludedGames);
    return clips.filter(c => (!keepYears.size || keepYears.has(yearOf(c))) && !skipGames.has(c.category_id ?? ""));
}

/** A name that is safe as a folder on Windows and Linux */
export function folderName(name: string) {
    const safe = name
        // eslint-disable-next-line no-control-regex
        .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100)
        .replace(/[. ]+$/, "");
    return /^(con|prn|aux|nul|com\d|lpt\d)$/i.test(safe) || !safe ? "Unknown game" : safe;
}

/** Only Medal's own HTTPS servers, like Medal's downloader */
export function isMedalUrl(url: string) {
    try {
        const { protocol, hostname } = new URL(url);
        return protocol === "https:" && (hostname === "medal.tv" || hostname.endsWith(".medal.tv"));
    } catch {
        return false;
    }
}

export class HttpError extends Error {
    readonly status: number;
    constructor(status: number) {
        super(`HTTP ${status}`);
        this.status = status;
    }
}

/**
 * Worth trying again: connection problems and the server being busy or down. A 403 or 404 is not, since the same link
 * will fail again; those clips need a fresh link, which "Retry failed" gets by asking Medal again.
 */
export function isRetryable(error: unknown) {
    if (error instanceof HttpError) return error.status === 408 || error.status === 425 || error.status === 429 || error.status >= 500;
    return !(error instanceof Error && error.name === "AbortError");
}

/** Wait before attempt `attempt` (2, 3, ...): 2 s, 4 s, 8 s, ... up to a minute, give or take a quarter */
export function backoffMs(attempt: number, random = Math.random) {
    const base = Math.min(60_000, 1000 * 2 ** (attempt - 1));
    return Math.round(base * (0.75 + random() / 2));
}

/** Runs `work` for every item, `parallel` at a time, trying each up to `attempts` times */
export async function runQueue<T>(items: T[], {
    parallel,
    attempts,
    work,
    onRetry,
    onDone,
    signal,
    wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms)),
}: {
    parallel: number;
    attempts: number;
    work(item: T, attempt: number): Promise<"done" | "skipped">;
    /** Called before waiting `delayMs` to try `item` again */
    onRetry?(item: T, attempt: number, error: unknown, delayMs: number): void;
    onDone(item: T, result: "done" | "skipped" | { error: unknown; }): void;
    signal?: AbortSignal;
    wait?(ms: number): Promise<void>;
}) {
    const queue = [...items];
    const worker = async () => {
        for (let item = queue.shift(); item !== undefined && !signal?.aborted; item = queue.shift()) {
            for (let attempt = 1; ; attempt++) {
                try {
                    onDone(item, await work(item, attempt));
                    break;
                } catch (error) {
                    if (signal?.aborted) return;
                    if (attempt >= attempts || !isRetryable(error)) {
                        onDone(item, { error });
                        break;
                    }
                    const delay = backoffMs(attempt + 1);
                    onRetry?.(item, attempt + 1, error, delay);
                    await wait(delay);
                    if (signal?.aborted) return;
                }
            }
        }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(parallel, items.length)) }, worker));
}
