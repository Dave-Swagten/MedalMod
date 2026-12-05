// The parts of the updater that touch files, without Electron, so they can be tested on their own.
import { createHash } from "crypto";
import { copyFileSync, existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "fs";
import { basename, join } from "path";
import { inflateRawSync } from "zlib";

/** The files of a MedalMod build, as in medalmod-dist.zip and %APPDATA%\MedalMod\dist */
export const DIST_FILES = ["main.js", "preload.js", "renderer.js"] as const;

/**
 * Checks downloaded release files against the release's SHA256SUMS (sha256sum's format: "<hex>  <name>" per line).
 * Throws when a file isn't listed or doesn't match, so a broken or tampered download is never installed.
 */
export function verifyChecksums(sums: string, files: Record<string, Buffer>) {
    const listed = new Map<string, string>();
    for (const line of sums.split(/\r?\n/)) {
        const m = line.match(/^([0-9a-f]{64}) [ *](.+)$/i);
        if (m) listed.set(m[2].trim(), m[1].toLowerCase());
    }
    for (const [name, data] of Object.entries(files)) {
        const want = listed.get(name);
        if (!want) throw new Error(`SHA256SUMS has no ${name}`);
        if (createHash("sha256").update(data).digest("hex") !== want) throw new Error(`${name} failed its checksum`);
    }
}

/** "v1.2.3" or "1.2.3" as [1, 2, 3]; null for anything else, like a development build's "v1.2.3-4-gabc-dirty" */
export function parseVersion(v: string): [number, number, number] | null {
    const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v.trim());
    return m ? [+m[1], +m[2], +m[3]] : null;
}

/** Whether `latest` is a newer release than `current` */
export function isNewer(latest: string, current: string) {
    const a = parseVersion(latest), b = parseVersion(current);
    if (!a || !b) return false;
    for (let i = 0; i < 3; i++) if (a[i] !== b[i]) return a[i] > b[i];
    return false;
}

/**
 * The files in a zip, by name without folders. Handles what PowerShell's Compress-Archive writes:
 * stored or deflated entries, found through the central directory.
 */
export function readZip(zip: Buffer): Map<string, Buffer> {
    // the end of central directory record is in the last 64 KiB + 22 bytes
    let eocd = -1;
    for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65557); i--) {
        if (zip.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error("not a zip file");
    const count = zip.readUInt16LE(eocd + 10);
    let p = zip.readUInt32LE(eocd + 16);
    const files = new Map<string, Buffer>();
    for (let n = 0; n < count; n++) {
        if (zip.readUInt32LE(p) !== 0x02014b50) throw new Error("broken zip central directory");
        const method = zip.readUInt16LE(p + 10);
        const compressedSize = zip.readUInt32LE(p + 20), size = zip.readUInt32LE(p + 24);
        const nameLen = zip.readUInt16LE(p + 28), extraLen = zip.readUInt16LE(p + 30), commentLen = zip.readUInt16LE(p + 32);
        const offset = zip.readUInt32LE(p + 42);
        const name = zip.toString("utf8", p + 46, p + 46 + nameLen);
        p += 46 + nameLen + extraLen + commentLen;
        if (name.endsWith("/") || name.endsWith("\\")) continue;

        if (zip.readUInt32LE(offset) !== 0x04034b50) throw new Error(`broken zip entry ${name}`);
        const start = offset + 30 + zip.readUInt16LE(offset + 26) + zip.readUInt16LE(offset + 28);
        const compressed = zip.subarray(start, start + compressedSize);
        const data = method === 0 ? Buffer.from(compressed) : method === 8 ? inflateRawSync(compressed) : null;
        if (!data) throw new Error(`zip entry ${name} uses an unsupported compression method (${method})`);
        if (data.length !== size) throw new Error(`zip entry ${name} has the wrong size`);
        files.set(basename(name.replaceAll("\\", "/")), data);
    }
    return files;
}

/**
 * Replaces the build in `dir` with `files`. The new files are written next to it first, so a failed
 * download or a full disk leaves the old build alone; if a swap fails halfway the old files come back.
 */
export function replaceDist(dir: string, files: Map<string, Buffer>) {
    for (const f of DIST_FILES) {
        if (!files.get(f)?.length) throw new Error(`the update is missing ${f}`);
    }
    const staged = join(dir, ".update"), backup = join(dir, ".backup");
    rmSync(staged, { recursive: true, force: true });
    rmSync(backup, { recursive: true, force: true });
    mkdirSync(staged, { recursive: true });
    mkdirSync(backup, { recursive: true });
    for (const f of DIST_FILES) writeFileSync(join(staged, f), files.get(f)!);
    for (const f of DIST_FILES) if (existsSync(join(dir, f))) copyFileSync(join(dir, f), join(backup, f));

    // main.js last: it decides which version starts, so it only changes once the others have
    const order = ["preload.js", "renderer.js", "main.js"] as const;
    const done: string[] = [];
    try {
        for (const f of order) {
            renameSync(join(staged, f), join(dir, f));
            done.push(f);
        }
    } catch (e) {
        for (const f of done) {
            try { copyFileSync(join(backup, f), join(dir, f)); } catch { /* best effort */ }
        }
        throw e;
    } finally {
        rmSync(staged, { recursive: true, force: true });
    }
    rmSync(backup, { recursive: true, force: true });
}

/** Writes a file by renaming a finished copy over it, so a running or half-written file is never left behind */
export function replaceFile(path: string, data: Buffer) {
    const tmp = `${path}.new`;
    writeFileSync(tmp, data);
    renameSync(tmp, path);
}
