import assert from "node:assert/strict";
import { test } from "node:test";

import { applyPatches, canonicalizeMatch } from "../src/shared/patches.ts";

const silent = { warn() { } };
const code = `(0,e.jsx)(r,{to:"/settings/advanced",children:"Advanced"})`;

test("\\i matches minified identifiers but not escaped \\\\i", () => {
    assert.ok(canonicalizeMatch(/\(0,\i\.jsx\)\(\i,/).test(code));
    assert.equal(canonicalizeMatch(/a\\i/).source, String.raw`a\\i`);
});

test("$self points at the plugin and only matching files are patched", () => {
    const patches = [{
        plugin: "Foo",
        find: "/settings/advanced",
        replacement: { match: /children:"Advanced"/, replace: "children:$self.label()" },
    }, {
        plugin: "Bar",
        find: "not in this file",
        replacement: { match: /x/, replace: "y" },
    }];
    const { code: out, patchedBy } = applyPatches(code, patches, silent);
    assert.equal(out, `(0,e.jsx)(r,{to:"/settings/advanced",children:MedalMod.plugins["Foo"].label()})`);
    assert.deepEqual(patchedBy, ["Foo"]);
});

test("group patches roll back when one replacement misses", () => {
    const warnings: string[] = [];
    const { code: out, patchedBy, failed } = applyPatches(code, [{
        plugin: "G",
        find: "advanced",
        group: true,
        replacement: [{ match: "Advanced", replace: "X" }, { match: "missing", replace: "Y" }],
    }], { warn: (m: string) => warnings.push(m) });
    assert.equal(out, code);
    assert.deepEqual(patchedBy, []);
    assert.equal(warnings.length, 2);
    assert.deepEqual(failed, [{ plugin: "G", match: "missing" }]);
});
