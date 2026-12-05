import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { crc32, deflateRawSync } from "node:zlib";

import { isNewer, parseVersion, readZip, replaceDist } from "../src/main/updateFiles.ts";

/** A minimal zip writer, laid out like PowerShell's Compress-Archive output */
function zip(entries: [name: string, data: string, deflate: boolean][]) {
    const local: Buffer[] = [], central: Buffer[] = [];
    let offset = 0;
    for (const [name, text, deflate] of entries) {
        const data = Buffer.from(text), body = deflate ? deflateRawSync(data) : data, n = Buffer.from(name);
        const h = Buffer.alloc(30);
        h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(deflate ? 8 : 0, 8);
        h.writeUInt32LE(crc32(data), 14); h.writeUInt32LE(body.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
        const c = Buffer.alloc(46);
        c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(deflate ? 8 : 0, 10);
        c.writeUInt32LE(crc32(data), 16); c.writeUInt32LE(body.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28);
        c.writeUInt32LE(offset, 42);
        local.push(h, n, body);
        central.push(c, n);
        offset += 30 + n.length + body.length;
    }
    const cd = Buffer.concat(central), end = Buffer.alloc(22);
    end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10);
    end.writeUInt32LE(cd.length, 12); end.writeUInt32LE(offset, 16);
    return Buffer.concat([...local, cd, end]);
}

const build = (v: string) => new Map(["main.js", "preload.js", "renderer.js"].map(f => [f, Buffer.from(`${f} ${v}`)]));

test("only clean release versions count, and only newer ones", () => {
    assert.deepEqual(parseVersion("v0.6.1"), [0, 6, 1]);
    assert.equal(parseVersion("v0.6.1-3-g3277e5d-dirty"), null);
    assert.equal(parseVersion("dev"), null);
    assert.ok(isNewer("v0.6.2", "v0.6.1"));
    assert.ok(isNewer("v0.10.0", "v0.9.9"));
    assert.ok(isNewer("v1.0.0", "v0.99.99"));
    assert.ok(!isNewer("v0.6.1", "v0.6.1"));
    assert.ok(!isNewer("v0.6.0", "v0.6.1"));
    assert.ok(!isNewer("v0.7.0", "v0.6.1-2-gabc"));
});

test("reads stored and deflated zip entries by file name", () => {
    const files = readZip(zip([
        ["main.js", "console.log('main')".repeat(50), true],
        ["preload.js", "preload", false],
        ["sub\\renderer.js", "renderer", true],
        ["folder/", "", false],
    ]));
    assert.deepEqual([...files.keys()].sort(), ["main.js", "preload.js", "renderer.js"]);
    assert.equal(files.get("main.js")!.toString(), "console.log('main')".repeat(50));
    assert.equal(files.get("preload.js")!.toString(), "preload");
    assert.equal(files.get("renderer.js")!.toString(), "renderer");
    assert.throws(() => readZip(Buffer.from("not a zip at all, just some text that is long enough")), /not a zip/);
});

test("replaces the build and cleans up after itself", () => {
    const dir = mkdtempSync(join(tmpdir(), "medalmod-update-"));
    try {
        for (const [f, d] of build("old")) writeFileSync(join(dir, f), d);
        replaceDist(dir, build("new"));
        for (const f of ["main.js", "preload.js", "renderer.js"]) assert.equal(readFileSync(join(dir, f), "utf8"), `${f} new`);
        assert.deepEqual(readdirSync(dir).sort(), ["main.js", "preload.js", "renderer.js"]);
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test("an incomplete update leaves the old build alone", () => {
    const dir = mkdtempSync(join(tmpdir(), "medalmod-update-"));
    try {
        for (const [f, d] of build("old")) writeFileSync(join(dir, f), d);
        const broken = build("new");
        broken.delete("renderer.js");
        assert.throws(() => replaceDist(dir, broken), /missing renderer\.js/);
        for (const f of ["main.js", "preload.js", "renderer.js"]) assert.equal(readFileSync(join(dir, f), "utf8"), `${f} old`);
        assert.ok(!existsSync(join(dir, ".update")));
    } finally {
        rmSync(dir, { recursive: true, force: true });
    }
});

test("verifyChecksums accepts files matching SHA256SUMS and refuses anything else", async () => {
    const { verifyChecksums } = await import("../src/main/updateFiles.ts");
    const { createHash } = await import("node:crypto");
    const zipData = Buffer.from("zip"), exe = Buffer.from("MZexe");
    const sha = (b: Buffer) => createHash("sha256").update(b).digest("hex");
    const sums = `${sha(zipData)}  medalmod-dist.zip\n${sha(exe)} *MedalModPatcher.exe\n`;
    verifyChecksums(sums, { "medalmod-dist.zip": zipData, "MedalModPatcher.exe": exe });
    assert.throws(() => verifyChecksums(sums, { "medalmod-dist.zip": Buffer.from("zap") }), /failed its checksum/);
    assert.throws(() => verifyChecksums(sums, { "other.zip": zipData }), /SHA256SUMS has no other\.zip/);
});
