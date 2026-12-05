import assert from "node:assert/strict";
import { test } from "node:test";

import { applyFilter, backoffMs, folderName, gameCounts, HttpError, isMedalUrl, isRetryable, runQueue, yearCounts } from "../src/plugins/bulkDownload/logic.ts";

const at = (y: number, m = 6) => new Date(y, m, 1).getTime() / 1000;
const clips = [
    { local_content_id: "a", category_id: "cs2", created_at: at(2026) },
    { local_content_id: "b", category_id: "cs2", created_at: at(2025) },
    { local_content_id: "c", category_id: "rl", created_at: at(2026) },
    { local_content_id: "d", category_id: null, created_at: at(2024) },
];

test("counts clips per year, newest first", () => {
    assert.deepEqual(yearCounts(clips), [{ year: 2026, count: 2 }, { year: 2025, count: 1 }, { year: 2024, count: 1 }]);
});

test("counts clips per game, most first, and names games without one", () => {
    assert.deepEqual(gameCounts(clips, { cs2: "Counter-Strike 2", rl: "Rocket League" }), [
        { id: "cs2", name: "Counter-Strike 2", count: 2 },
        { id: "", name: "No game", count: 1 },
        { id: "rl", name: "Rocket League", count: 1 },
    ]);
});

test("filters by years and left-out games", () => {
    const ids = (f: Parameters<typeof applyFilter>[1]) => applyFilter(clips, f).map(c => c.local_content_id);
    assert.deepEqual(ids({ years: [], excludedGames: [] }), ["a", "b", "c", "d"]);
    assert.deepEqual(ids({ years: [2026], excludedGames: [] }), ["a", "c"]);
    assert.deepEqual(ids({ years: [2026, 2024], excludedGames: ["rl"] }), ["a", "d"]);
    assert.deepEqual(ids({ years: [], excludedGames: [""] }), ["a", "b", "c"]);
});

test("game folder names are safe on Windows and Linux", () => {
    assert.equal(folderName("Counter-Strike 2"), "Counter-Strike 2");
    assert.equal(folderName('Tom Clancy\'s: "Siege" / X?'), "Tom Clancy's Siege X");
    assert.equal(folderName("Game..."), "Game");
    assert.equal(folderName("CON"), "Unknown game");
    assert.equal(folderName("../.."), "Unknown game");
});

test("only downloads from Medal's HTTPS servers", () => {
    assert.ok(isMedalUrl("https://cdn.medal.tv/clip.mp4"));
    assert.ok(isMedalUrl("https://medal.tv/x"));
    assert.ok(!isMedalUrl("http://cdn.medal.tv/clip.mp4"));
    assert.ok(!isMedalUrl("https://medal.tv.evil.com/x"));
    assert.ok(!isMedalUrl("not a url"));
});

test("retries connection problems and busy servers, not dead links", () => {
    assert.ok(isRetryable(new Error("socket hang up")));
    assert.ok(isRetryable(new HttpError(503)));
    assert.ok(isRetryable(new HttpError(429)));
    assert.ok(!isRetryable(new HttpError(403)));
    assert.ok(!isRetryable(new HttpError(404)));
    assert.ok(!isRetryable(Object.assign(new Error("x"), { name: "AbortError" })));
});

test("waits longer each try, up to a minute", () => {
    assert.equal(backoffMs(2, () => 0.5), 2000);
    assert.equal(backoffMs(3, () => 0.5), 4000);
    assert.equal(backoffMs(20, () => 0.5), 60000);
});

test("runs the queue in parallel, retrying until it works or gives up", async () => {
    const tries = new Map<string, number>();
    const results: Record<string, unknown> = {};
    let running = 0, most = 0;
    await runQueue(["ok", "flaky", "dead", "gone", "skip"], {
        parallel: 2,
        attempts: 3,
        wait: async () => { },
        async work(item) {
            tries.set(item, (tries.get(item) ?? 0) + 1);
            running++; most = Math.max(most, running);
            await new Promise(r => setTimeout(r, 1));
            running--;
            if (item === "flaky" && tries.get(item)! < 3) throw new HttpError(503);
            if (item === "dead") throw new Error("offline");
            if (item === "gone") throw new HttpError(404);
            return item === "skip" ? "skipped" : "done";
        },
        onDone: (item, r) => { results[item] = typeof r === "string" ? r : "failed"; },
    });
    assert.deepEqual(results, { ok: "done", flaky: "done", dead: "failed", gone: "failed", skip: "skipped" });
    assert.deepEqual(Object.fromEntries(tries), { ok: 1, flaky: 3, dead: 3, gone: 1, skip: 1 });
    assert.equal(most, 2);
});

test("stops when cancelled", async () => {
    const controller = new AbortController();
    const done: string[] = [];
    await runQueue(["a", "b", "c"], {
        parallel: 1,
        attempts: 1,
        signal: controller.signal,
        async work(item) { if (item === "a") controller.abort(); return "done"; },
        onDone: item => done.push(item),
    });
    assert.deepEqual(done, ["a"]);
});
