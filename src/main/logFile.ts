// Saves what MedalMod says to a file per run, for Share logs: Medal has no console on Windows, so it would be lost.
// Imported first, so nothing is missed. On Linux, medaltv-linux saves all of Medal's output instead.
import { app } from "electron";
import { appendFileSync, mkdirSync, readdirSync, readFileSync, rmSync } from "fs";
import { join } from "path";
import { format } from "util";

const KEEP = 5;
const DIR = join(app.getPath("appData"), "MedalMod", "logs");
let file: string | null = null;

/** medaltv-linux's report (its loader.js), given MedalMod's part of it; not there on Windows */
export const linuxReport = () => (globalThis as any).__medaltvLinuxLogs as ((medalMod: string[]) => Promise<string>) | undefined;

function append(text: string) {
    if (!file) return;
    try { appendFileSync(file, `${new Date().toTimeString().slice(0, 8)} ${text}\n`); } catch {}
}

const runs = () => readdirSync(DIR).filter(f => f.endsWith(".log")).sort().reverse();

/** What this run and the one before it saved, this one first */
export function savedRuns() {
    try {
        return runs().slice(0, 2).map(f => readFileSync(join(DIR, f), "utf8"));
    } catch {
        return [];
    }
}

if (!linuxReport()) try {
    mkdirSync(DIR, { recursive: true });
    for (const old of runs().slice(KEEP - 1)) rmSync(join(DIR, old), { force: true });
    file = join(DIR, `${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}-${process.pid}.log`);

    for (const level of ["log", "info", "warn", "error"] as const) {
        const original = console[level];
        console[level] = (...args: unknown[]) => {
            original.apply(console, args);
            if (String(args[0]).startsWith("[MedalMod]")) append(format(...args));
        };
    }
    let crashed = false, window = false;
    process.on("uncaughtExceptionMonitor", e => { crashed = true; append(`Uncaught ${e?.stack ?? e}`); });
    app.on("browser-window-created", () => { window = true; });
    // MedalMod's part in Medal's window
    app.on("web-contents-created", (_, contents) => contents.on("console-message", (event: any, _level: any, message: any) => {
        const text = String(event.message ?? message);
        if (text.startsWith("[MedalMod]")) append(text);
    }));
    // opening Medal while it runs starts a second one that only shows the first: not a run worth keeping
    process.on("exit", () => {
        if (!window && !crashed && file && !app.hasSingleInstanceLock()) rmSync(file, { force: true });
    });
} catch (e) {
    console.error("[MedalMod] Could not save this run's log", e);
}
