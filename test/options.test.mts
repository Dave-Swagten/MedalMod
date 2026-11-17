import assert from "node:assert/strict";
import { test } from "node:test";

import { DEFAULT_SETTINGS, optionsProxy, type Plugin, type Settings } from "../src/shared/definePlugin.ts";

const plugin: Plugin = {
    name: "Test",
    description: "",
    options: {
        template: { type: "string", default: "{game}" },
        count: { type: "number", default: 3 },
    },
};

test("options fall back to defaults and save changes", () => {
    const settings: Settings = structuredClone(DEFAULT_SETTINGS);
    let saves = 0;
    const opts = optionsProxy(plugin, () => settings, () => saves++);

    assert.equal(opts.template, "{game}");
    opts.count = 5;
    assert.equal(opts.count, 5);
    assert.equal(saves, 1);
    assert.deepEqual(settings.plugins.Test, { options: { count: 5 } });
    assert.deepEqual({ ...opts }, { template: "{game}", count: 5 });
});

test("options keep the enabled flag and are read-only without save", () => {
    const settings: Settings = { ...structuredClone(DEFAULT_SETTINGS), plugins: { Test: { enabled: true, options: { template: "x" } } } };
    const opts = optionsProxy(plugin, () => settings);

    assert.equal(opts.template, "x");
    assert.throws(() => { opts.template = "y"; });
    assert.equal(settings.plugins.Test.enabled, true);
});
