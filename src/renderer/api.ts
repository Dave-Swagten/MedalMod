// Small wrappers over Medal's own bridge (window.MedalIPC) so plugins don't each rediscover it.

import type { MedalEvent } from "../shared/definePlugin.ts";

declare const MedalIPC: any;

// ---------------------------------------------------------------------------------------------
// Events

/**
 * Plugins start before Medal's preload has exposed MedalIPC, so subscribing waits for the page to load if needed.
 * Returns an unsubscribe function that works either way.
 */
function whenReady(subscribe: () => () => void): () => void {
    let off: (() => void) | undefined;
    let cancelled = false;
    const run = () => { if (!cancelled) off = subscribe(); };
    if (typeof MedalIPC !== "undefined") run();
    else document.addEventListener("DOMContentLoaded", run, { once: true });
    return () => { cancelled = true; off?.(); };
}

export const events = {
    /** Listen to one of Medal's main-process events. Returns a function that stops listening. */
    on(event: MedalEvent | (string & {}), listener: (payload: any) => void): () => void {
        return whenReady(() => MedalIPC.onEvent(event, listener));
    },
    /**
     * Listen to a runtime state key, e.g. "gameState" (what's being played right now) or "lowDiskSpace".
     * The listener gets the new value.
     */
    onState(key: string, listener: (value: any) => void): () => void {
        return whenReady(() => MedalIPC.runtimeState.onChange((change: { key: string; value: unknown; }) => {
            if (change.key === key) listener(change.value);
        }));
    },
    /** Current value of a runtime state key, e.g. "gameState" */
    getState(key: string): Promise<any> {
        return MedalIPC.runtimeState.get(key);
    },
};

// ---------------------------------------------------------------------------------------------
// Clips

/** One row of Medal's clip database, as Medal returns it (metadata already parsed) */
export interface Clip {
    local_content_id: string;
    remote_content_id: string | null;
    category_id: string | null;
    /** Unix time in seconds */
    created_at: number;
    video_path: string | null;
    image_path: string | null;
    thumbnail_path: string | null;
    parent_id: string | null;
    metadata: ClipMetadata;
}

export interface ClipMetadata {
    title?: string;
    isFavorited?: boolean;
    /** Seconds */
    clipDuration?: number;
    tags?: string[];
    userTags?: string[];
    collections?: string[];
    bookmarks?: unknown[];
    /** Present on uploaded clips: Medal's server copy, including `category.categoryName` */
    remoteContent?: any;
    /** Recorder details: processName, activeWindowTitle, eventData { mapCode, rankedPlaylist, inGameRank }, ... */
    recorder?: any;
    gameState?: any;
    [key: string]: any;
}

/** Medal's own query options for getContents; all optional */
export interface ClipQuery {
    sortOrder?: "newest" | "oldest" | (string & {});
    /** Game id, or a list of them */
    categoryId?: string | string[];
    /** Unix seconds */
    createdFromSeconds?: number;
    createdToSeconds?: number;
    textSearch?: string;
    localContentId?: string | string[];
    remoteContentId?: string | string[] | true;
    hasLocalContent?: boolean;
    tags?: string[];
    collectionIds?: string[];
    /** Defaults to 100 */
    limit?: number;
    offset?: number;
    [key: string]: unknown;
}

export const clips = {
    /** Clips matching a query, newest first by default */
    async list(query: ClipQuery = {}): Promise<Clip[]> {
        return (await MedalIPC.getContents(query))?.contents ?? [];
    },
    async get(id: string): Promise<Clip | undefined> {
        return (await clips.list({ localContentId: id, limit: 1 }))[0];
    },
    async newest(count = 1): Promise<Clip[]> {
        return clips.list({ limit: count });
    },
    /** Every clip, fetched in pages. Can be a few thousand rows. */
    async all(query: ClipQuery = {}): Promise<Clip[]> {
        const out: Clip[] = [];
        for (let offset = 0; ; offset += 500) {
            const page = await clips.list({ ...query, limit: 500, offset });
            out.push(...page);
            if (page.length < 500) return out;
        }
    },
    /**
     * Changes a clip's metadata (merged with what is there) and refreshes Medal's lists.
     * Only the copy on this PC changes: titles of uploaded clips are not changed on medal.tv.
     */
    async update(id: string, metadata: Partial<ClipMetadata>): Promise<void> {
        const clip = await clips.get(id);
        if (!clip) throw new Error(`[MedalMod] No clip ${id}`);
        await MedalIPC.updateContent({ local_content_id: id }, { metadata: { ...clip.metadata, ...metadata } });
        MedalIPC.emitEvent("contentChanged", { updated: [id] });
    },
    /** Moves a clip to Recently deleted (it can be restored from there) */
    async delete(id: string): Promise<void> {
        await MedalIPC.deleteContent({ local_content_id: id });
        MedalIPC.emitEvent("contentChanged", { deleted: [id] });
    },
    /** Opens Explorer with the clip's video file selected */
    showInFolder(clip: Clip) {
        const path = clip.video_path ?? clip.image_path;
        if (path) MedalIPC.fs.showInFolder(path);
    },
    /** Game name, from the uploaded copy or Medal's game list (null if unknown) */
    async gameName(clip: Clip): Promise<string | null> {
        const name = clip.metadata.remoteContent?.category?.categoryName;
        if (name || !clip.category_id) return name ?? null;
        return (await games())[clip.category_id] ?? null;
    },
};

let gameNames: Promise<Record<string, string>> | undefined;

/** Game id → name for every game you have clips of, cached for the session */
function games() {
    // games and Roblox-style subgames, as [id, { categoryName }] pairs, built from your own clips
    return gameNames ??= MedalIPC.getCategories()
        .then((list: [string, { categoryName?: string; }][]) => Object.fromEntries(list.flatMap(([id, c]) => c?.categoryName ? [[id, c.categoryName]] : [])))
        .catch(() => ({}));
}
