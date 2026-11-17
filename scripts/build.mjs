import { execFileSync } from "child_process";
import * as esbuild from "esbuild";

const shared = {
    bundle: true,
    sourcemap: "inline",
    logLevel: "info",
    jsx: "transform",
    jsxFactory: "MedalMod.React.createElement",
    jsxFragment: "MedalMod.React.Fragment",
};

const node = { ...shared, platform: "node", format: "cjs", target: "node22", external: ["electron"] };

const configs = [
    { ...node, entryPoints: ["src/main/index.ts"], outfile: "dist/main.js" },
    { ...node, entryPoints: ["src/preload.ts"], outfile: "dist/preload.js" },
    { ...shared, platform: "browser", format: "iife", target: "chrome130", entryPoints: ["src/renderer/index.ts"], outfile: "dist/renderer.js" },
];

if (process.argv.includes("--watch")) {
    for (const c of configs) await (await esbuild.context(c)).watch();
} else {
    await Promise.all(configs.map(c => esbuild.build(c)));
    // the patcher embeds dist/, so it is published after esbuild
    execFileSync("dotnet", ["publish", "patcher", "-c", "Release", "-o", "release", "--nologo", "-v", "quiet"], { stdio: "inherit" });
}
