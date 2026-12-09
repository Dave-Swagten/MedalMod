import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { installedPlugins, installPlugin, readState, uninstallPlugin } from "../src/main/storeFiles.ts";
import { compatibility, hasUpdate, isNewerVersion, parseIndex, type StorePlugin } from "../src/shared/store.ts";

const CODE = Buffer.from(`definePlugin({ name: "PlayerTweaks", description: "test" });`);

function entry(over: Partial<StorePlugin> = {}): StorePlugin {
    return {
        name: "PlayerTweaks", description: "d", version: "1.0.0", authors: [{ name: "A", github: "a" }], tags: ["player"],
        platforms: null, minMedalMod: null, changes: null, native: [], patches: 0, options: 0, enabledByDefault: false,
        file: "plugins/PlayerTweaks/plugin.js", sha256: createHash("sha256").update(CODE).digest("hex"), size: CODE.length,
        readme: null, screenshot: null, source: "https://github.com/x", updated: "2026-12-09T00:00:00Z", ...over,
    };
}

const dirs = () => {
    const root = mkdtempSync(join(tmpdir(), "medalmod-store-"));
    return { root, plugins: root, data: root };
};

test("parseIndex keeps well-formed entries and drops ones pointing elsewhere", () => {
    const index = parseIndex({
        schema: 1, generated: "x",
        plugins: [entry(), entry({ name: "Evil", file: "../../etc/passwd" }), entry({ name: "Other", file: "plugins/PlayerTweaks/plugin.js" }), { name: 1 }],
    });
    assert.deepEqual(index.plugins.map(p => p.name), ["PlayerTweaks"]);
    assert.throws(() => parseIndex({ schema: 99, plugins: [] }), /newer MedalMod/);
    assert.throws(() => parseIndex("nope"), /can't read/);
});

test("compatibility: system and minimum MedalMod version; dev builds are new enough", () => {
    assert.equal(compatibility(entry({ platforms: ["linux"] }), "win32", "v0.11.0").ok, false);
    assert.equal(compatibility(entry({ platforms: ["linux"] }), "linux", "v0.11.0").ok, true);
    assert.equal(compatibility(entry({ minMedalMod: "0.12.0" }), "linux", "v0.11.0").ok, false);
    assert.equal(compatibility(entry({ minMedalMod: "0.12.0" }), "linux", "v0.11.0-3-gabc-dirty").ok, true);
    assert.ok(isNewerVersion("1.10.0", "1.9.0"));
    assert.ok(hasUpdate(entry({ version: "1.0.1" }), { version: "1.0.0", sha256: "", file: "", installedAt: "" }));
    assert.ok(!hasUpdate(entry(), undefined));
});

test("install verifies, saves and records; uninstall removes only what the store installed", () => {
    const d = dirs();
    installPlugin(d.plugins, d.data, entry(), CODE);
    assert.equal(readFileSync(join(d.plugins, "PlayerTweaks.js"), "utf8"), CODE.toString());
    assert.equal(readState(d.data).plugins.PlayerTweaks.version, "1.0.0");
    assert.deepEqual(installedPlugins(d.plugins, d.data).PlayerTweaks.modified, false);

    writeFileSync(join(d.plugins, "PlayerTweaks.js"), "// edited");
    assert.equal(installedPlugins(d.plugins, d.data).PlayerTweaks.modified, true);

    uninstallPlugin(d.plugins, d.data, "PlayerTweaks");
    assert.ok(!existsSync(join(d.plugins, "PlayerTweaks.js")));
    assert.deepEqual(readState(d.data).plugins, {});
    assert.throws(() => uninstallPlugin(d.plugins, d.data, "PlayerTweaks"), /wasn't installed from the store/);
    rmSync(d.root, { recursive: true });
});

test("a bad download is never installed", () => {
    const d = dirs();
    assert.throws(() => installPlugin(d.plugins, d.data, entry(), Buffer.from("x".repeat(CODE.length))), /checksum/);
    assert.throws(() => installPlugin(d.plugins, d.data, entry(), CODE.subarray(1)), /completely/);
    const broken = Buffer.from("definePlugin({");
    assert.throws(() => installPlugin(d.plugins, d.data, entry({ size: broken.length, sha256: createHash("sha256").update(broken).digest("hex") }), broken), /syntax error/);
    assert.ok(!existsSync(join(d.plugins, "PlayerTweaks.js")));
    rmSync(d.root, { recursive: true });
});

test("a plugin file the user put there is never overwritten", () => {
    const d = dirs();
    writeFileSync(join(d.plugins, "PlayerTweaks.js"), "// mine");
    assert.throws(() => installPlugin(d.plugins, d.data, entry(), CODE), /didn't come from the store/);
    assert.equal(readFileSync(join(d.plugins, "PlayerTweaks.js"), "utf8"), "// mine");
    rmSync(d.root, { recursive: true });
});
