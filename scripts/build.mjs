import { execFileSync } from "child_process";
import * as esbuild from "esbuild";
import { builtinModules } from "module";

// plugin files are bundled into the renderer too; their native code may require() Node modules,
// which only ever runs in the main process
const nodeModules = ["electron", ...builtinModules, ...builtinModules.map(m => `node:${m}`)];

// a release's tag, or the nearest tag plus commits for a local build
function version() {
    if (process.env.GITHUB_REF_NAME?.startsWith("v")) return process.env.GITHUB_REF_NAME;
    try {
        return execFileSync("git", ["describe", "--tags", "--dirty"], { encoding: "utf8" }).trim();
    } catch {
        return "dev";
    }
}

const watch = process.argv.includes("--watch");

// release builds are minified without sourcemaps; watch builds keep them for DevTools
const shared = {
    bundle: true,
    define: { MEDALMOD_VERSION: JSON.stringify(version()) },
    sourcemap: watch && "inline",
    minify: !watch,
    logLevel: "info",
    jsx: "transform",
    jsxFactory: "MedalMod.React.createElement",
    jsxFragment: "MedalMod.React.Fragment",
};

const node = { ...shared, platform: "node", format: "cjs", target: "node22", external: ["electron"] };

const configs = [
    { ...node, entryPoints: ["src/main/index.ts"], outfile: "dist/main.js" },
    { ...node, entryPoints: ["src/preload.ts"], outfile: "dist/preload.js" },
    { ...shared, platform: "browser", format: "iife", target: "chrome130", external: nodeModules, entryPoints: ["src/renderer/index.ts"], outfile: "dist/renderer.js" },
];

if (watch) {
    for (const c of configs) await (await esbuild.context(c)).watch();
} else {
    await Promise.all(configs.map(c => esbuild.build(c)));
    // the patcher embeds dist/, so it is published after esbuild
    execFileSync("dotnet", ["publish", "patcher", "-c", "Release", "-o", "release", "--nologo", "-v", "quiet"], { stdio: "inherit" });
}
