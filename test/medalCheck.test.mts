import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { checkLookups, checkPatches, lookupsIn, readInterface } from "../scripts/medalCheck.mts";

const files = new Map([
    ["renderer.min.js", 'var ads=flag("ads",!0);'],
    ["chunks/renderer-A.js", 'function a(){return"alpha"+"beta"}'],
]);

test("patches that fit are applied, one after the other", () => {
    const { problems, patched, count } = checkPatches([
        { name: "One", patches: [{ find: '"ads"', replacement: { match: /\i\("ads",!0\)/, replace: "!1" } }] },
        { name: "Two", patches: [{ find: "ads=!1", replacement: { match: "!1", replace: "off" } }] },
        { name: "None" },
    ], files);
    assert.deepEqual(problems, []);
    assert.equal(count, 2);
    assert.deepEqual([...patched], [["renderer.min.js", "var ads=off;"]]);
});

test("a patch whose code changed, or whose file is gone, is a problem", () => {
    const { problems } = checkPatches([
        { name: "Changed", patches: [{ find: '"ads"', replacement: { match: "missing", replace: "" } }] },
        { name: "Gone", patches: [{ find: "nowhere", replacement: { match: "x", replace: "" } }] },
    ], files);
    assert.deepEqual(problems, [
        "**Changed**: `renderer.min.js` no longer has `missing`",
        "**Gone**: no file has `nowhere`",
    ]);
});

test("lookups are read from the source, and need all their snippets in one file", () => {
    const lookups = lookupsIn(`
        const A = findExport(mod, "alpha", 'beta') as any;
        const B = <MedalMod.X y={MedalMod.findExport(await loadChunk("x"), "gamma")} />;
        // findExport(mod, "comment")
        findExport(mod, ...snippets); other(mod, "no");
    `);
    assert.deepEqual(lookups, [["alpha", "beta"], ["gamma"]]);
    assert.deepEqual(checkLookups([["alpha", "beta"], ["alpha", "ads"], ["gamma"]], files), [
        "**findExport**: no file has `alpha` with `ads`",
        "**findExport**: no file has `gamma`",
    ]);
});

test("only the window's code is read from an app.asar", () => {
    const contents = { "main.min.js": "main", "renderer.min.js": "é1", "renderer-A.js": "a", "A.css": "css" };
    let offset = 0;
    const entry = (name: keyof typeof contents) => {
        const size = Buffer.byteLength(contents[name]);
        offset += size;
        return { size, offset: String(offset - size) };
    };
    const json = Buffer.from(JSON.stringify({
        files: {
            "main.min.js": entry("main.min.js"),
            "renderer.min.js": entry("renderer.min.js"),
            chunks: { files: { "renderer-A.js": entry("renderer-A.js"), "A.css": entry("A.css"), "renderer-B.js": { size: 1, unpacked: true } } },
        },
    }));
    // the list is padded to 4 bytes
    const padded = Math.ceil(json.length / 4) * 4;
    const sizes = Buffer.alloc(16);
    [4, padded + 8, padded + 4, json.length].forEach((n, i) => sizes.writeUInt32LE(n, i * 4));

    const dir = mkdtempSync(join(tmpdir(), "medalmod-test-"));
    try {
        const file = join(dir, "app.asar");
        writeFileSync(file, Buffer.concat([sizes, json, Buffer.alloc(padded - json.length), Buffer.from(Object.values(contents).join(""))]));
        assert.deepEqual([...readInterface(file)], [["renderer.min.js", "é1"], ["chunks/renderer-A.js", "a"]]);
    } finally {
        rmSync(dir, { recursive: true });
    }
});
