import assert from "node:assert/strict";
import { test } from "node:test";

import path from "node:path";

import { isMedalsOwnFolder, parseRecorderName, patchNameParser, waitUntilWritten } from "../src/plugins/clipFolderImport/index.ts";

test("reads the game and time from gpu-screen-recorder's names", () => {
    assert.deepEqual(parseRecorderName("Fortnite - 2026-12-03 21-45-04"),
        { gameName: "Fortnite", createdAt: new Date(2026, 11, 3, 21, 45, 4).getTime() });
    assert.equal(parseRecorderName("Counter-Strike 2 - 2026-12-03_21-45-04")?.gameName, "Counter-Strike 2");
});

test("ignores other names and impossible dates", () => {
    for (const name of ["Replay_2026-12-03_21-30-58", "MedalTVFortnite20261203214504", "Fortnite - 2026-02-30 21-45-04", "Fortnite - 2026-12-03 25-45-04", "Fortnite"])
        assert.equal(parseRecorderName(name), null, name);
});

// a stand-in with the same shape as Medal's minified clip-name parser (our own code, not Medal's)
const medalParser = "function parse(e){const t=p.default.basename(e,p.default.extname(e));if(!t.startsWith(prefix))return null;return{gameName:\"medal\"}}";

test("Medal's name parser asks the hook first, then falls back to its own", () => {
    const patched = patchNameParser(medalParser);
    assert.notEqual(patched, medalParser);
    const parse = new Function("p", "prefix", `${patched};return parse`)({ default: path }, "MedalTV");
    (globalThis as any).__medalModParseClipName = (name: string) => name === "Fortnite - x" ? { gameName: "Fortnite" } : null;
    try {
        assert.deepEqual(parse("/clips/Fortnite - x.mp4"), { gameName: "Fortnite" });
        assert.deepEqual(parse("/clips/MedalTVFoo.mp4"), { gameName: "medal" });
        assert.equal(parse("/clips/other.mp4"), null);
    } finally {
        delete (globalThis as any).__medalModParseClipName;
    }
});

test("leaves Medal's code alone when the parser changed", () => {
    assert.equal(patchNameParser("function x(e){return null}"), "function x(e){return null}");
});

test("waits until the file size stops changing", async () => {
    const sizes = [0, 100, 250, 250];
    let reads = 0;
    await waitUntilWritten("clip.mp4", async () => sizes[Math.min(reads++, sizes.length - 1)], 1);
    assert.equal(reads, 4);
});

test("gives up when the file disappears", async () => {
    await assert.rejects(waitUntilWritten("gone.mp4", async () => { throw new Error("ENOENT"); }, 1));
});

test("Medal's own folders can't be watched, others next to them can", () => {
    for (const [folder, clips] of [
        ["C:\\Medal\\Imports", "C:\\Medal"],
        ["c:\\medal\\clips\\Fortnite\\", "C:/Medal/"],
        ["/home/a/Videos/Medal/Imports", "/home/a/Videos/Medal/"],
        // Medal's folder can be Videos itself
        ["/home/a/Videos/Imports", "/home/a/Videos"],
    ]) assert.equal(isMedalsOwnFolder(folder, clips), true, folder);
    for (const [folder, clips] of [
        ["/home/a/Videos/MedalImport", "/home/a/Videos/Medal"],
        ["/home/a/Videos/MedalImport", "/home/a/Videos"],
        ["D:\\OBS\\Clips", "C:\\Medal"],
        ["/home/a/Clips", ""],
    ]) assert.equal(isMedalsOwnFolder(folder, clips), false, folder);
});
