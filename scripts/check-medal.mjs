#!/usr/bin/env node
// Checks that MedalMod still fits a Medal version, without starting it: every built-in plugin's patches, that the
// patched code still parses, and the snippets MedalMod finds Medal's components by.
//
//   npm run check:medal -- <Medal's app.asar>      (_app.asar when MedalMod is installed)
//
// Prints what's broken as a Markdown list, which the Medal update check (.github/workflows/medal-update.yml) puts in
// the issue it opens. Exits with 1 if anything is, and with 2 if the check itself didn't work.
import * as esbuild from "esbuild";
import { globSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { builtinModules, createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { checkLookups, checkPatches, lookupsIn, readInterface } from "./medalCheck.mts";

const root = fileURLToPath(new URL("..", import.meta.url));

/** The built-in plugins, bundled first because Node can't run .tsx files */
async function loadPlugins() {
    const dir = mkdtempSync(join(tmpdir(), "medalmod-check-"));
    try {
        const outfile = join(dir, "plugins.cjs");
        await esbuild.build({
            entryPoints: [join(root, "src/plugins/index.ts")],
            outfile,
            bundle: true,
            platform: "node",
            format: "cjs",
            external: ["electron", ...builtinModules],
            define: { MEDALMOD_VERSION: '"check"' },
            jsxFactory: "MedalMod.React.createElement",
            jsxFragment: "MedalMod.React.Fragment",
            logLevel: "error",
        });
        return createRequire(import.meta.url)(outfile).default;
    } finally {
        rmSync(dir, { recursive: true });
    }
}

try {
    const asar = process.argv[2];
    if (!asar) throw new Error("Usage: npm run check:medal -- <Medal's app.asar>");

    const files = readInterface(asar);
    if (!files.size) throw new Error(`${asar} has none of Medal's interface code. With MedalMod installed, Medal's own file is _app.asar`);

    const { problems, patched, count } = checkPatches(await loadPlugins(), files);
    for (const [file, code] of patched) {
        await esbuild.transform(code, { format: "esm", logLevel: "silent" })
            .catch(e => problems.push(`\`${file}\` no longer parses with the patches applied: ${e.errors?.[0]?.text ?? e.message}`));
    }

    const lookups = globSync("src/{renderer,plugins}/**/*.{ts,tsx}", { cwd: root })
        .flatMap(f => lookupsIn(readFileSync(join(root, f), "utf8")));
    if (!count || !lookups.length) throw new Error("Found no patches or lookups to check");
    problems.push(...checkLookups(lookups, files));

    console.error(`Checked ${count} patches and ${lookups.length} lookups in ${files.size} files: ${problems.length || "no"} problem${problems.length === 1 ? "" : "s"}`);
    if (problems.length) {
        console.log(problems.map(p => `- ${p}`).join("\n"));
        process.exitCode = 1;
    }
} catch (e) {
    console.error(e);
    process.exitCode = 2;
}
