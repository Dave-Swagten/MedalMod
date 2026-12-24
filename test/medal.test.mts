import assert from "node:assert/strict";
import { test } from "node:test";

import core from "../src/plugins/_core/index.ts";
import { findExport } from "../src/renderer/medal.ts";
import { applyPatches } from "../src/shared/patches.ts";

test("React is found in its own chunk and in Medal's main file", () => {
    const patches = core.patches!.map(p => ({ ...p, plugin: core.name }));
    for (const before of ["", "var other=1;"]) {
        const code = `${before}var r=e=>{e.useState=1,e.__COMPILER_RUNTIME={__proto__:null,c:function(t){}},e.version="19"};`;
        const { code: out, failed } = applyPatches(code, patches, { warn() { } });
        assert.deepEqual(failed, []);
        const react: any = {};
        let handed: unknown;
        new Function("MedalMod", "react", `${out}r(react)`)({ plugins: { [core.name]: { setReact: (r: unknown) => { handed = r; } } } }, react);
        assert.equal(handed, react);
        assert.equal(react.version, "19");
    }
});

test("findExport skips proxies that can't be turned into text", () => {
    const proxy = new Proxy(function () { }, { get: () => ({}) });
    const wanted = () => "bg-second-layer";
    assert.throws(() => String(proxy));
    assert.equal(findExport({ a: proxy, b: null, c: wanted }, "bg-second-layer"), wanted);
    assert.throws(() => findExport({ a: proxy }, "bg-second-layer"), /Medal probably changed/);

    // as Medal's Sentry does
    const native = Function.prototype.toString;
    Function.prototype.toString = function (this: any) { return this === proxy ? {} as string : native.call(this); };
    try {
        assert.equal(findExport({ a: proxy, c: wanted }, "bg-second-layer"), wanted);
    } finally {
        Function.prototype.toString = native;
    }
});
