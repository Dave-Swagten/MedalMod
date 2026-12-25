// Share logs (the Overview page): one file to post when asking for help. On Linux medaltv-linux writes it, with
// MedalMod's part in it; on Windows MedalMod does.
import { app, shell } from "electron";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { arch, cpus, homedir, hostname, release, totalmem, userInfo, version } from "os";
import { join } from "path";

import plugins from "../plugins/index.ts";
import { isEnabled } from "../shared/definePlugin.ts";
import { patchFailures } from "./filePatcher.ts";
import { linuxReport, savedRuns } from "./logFile.ts";
import { medalErrors, redactor, reportText, stamp } from "./logText.ts";
import { readSettings } from "./paths.ts";
import { userPlugins } from "./userPlugins.ts";

const ERROR_FILES = ["main", "renderer"].flatMap(p => ["error", "exceptions", "rejections"].map(k => `${p}-${k}.log`));

let report: string | null = null;

function medalMod() {
    const settings = readSettings();
    const on = (list: typeof plugins) => list.filter(p => !p.required && isEnabled(p, settings)).map(p => p.name).join(", ") || "none";
    const failed = Object.entries(patchFailures).flatMap(([plugin, matches]) => matches.map(m => `  ${plugin}: ${m}`));
    return [
        `Version        ${MEDALMOD_VERSION}`,
        `Plugins on     ${on(plugins)}`,
        `Your plugins   ${on(userPlugins)}`,
        `Themes         ${settings.enabledThemes.join(", ") || "Medal's own"}`,
        ...failed.length ? ["Changes to Medal that didn't apply:", ...failed] : ["Changes to Medal all applied"],
    ];
}

async function graphics() {
    try {
        const info: any = await Promise.race([app.getGPUInfo("complete"), new Promise((_, no) => setTimeout(no, 5000))]);
        const active = info.gpuDevice?.find((d: any) => d.active) ?? info.gpuDevice?.[0];
        return [info.auxAttributes?.glRenderer, active?.driverVersion && `driver ${active.driverVersion}`].filter(Boolean).join(", ") || "unknown";
    } catch {
        return "unknown";
    }
}

const user = () => { try { return userInfo().username; } catch { return ""; } };
const read = (file: string) => { try { return readFileSync(file, "utf8").slice(-1_000_000); } catch { return ""; } };

export async function createReport() {
    const linux = linuxReport();
    if (linux) return report = await linux(medalMod());
    const redact = redactor({ home: homedir(), user: user(), host: hostname() });
    return report = reportText({
        system: [
            ["System", `${version()} (${release()}, ${arch()})`],
            ["Graphics", await graphics()],
            ["Processor", `${cpus()[0]?.model.trim() ?? "unknown"}, ${Math.round(totalmem() / 2 ** 30)} GB memory`],
            ["Medal", app.getVersion()],
            ["Electron", process.versions.electron ?? "unknown"],
        ],
        medalMod: medalMod(),
        runs: savedRuns(),
        errors: medalErrors(ERROR_FILES.map(f => read(join(app.getPath("userData"), ".logs", f))), redact),
    }, redact);
}

/** Saves the report last made (the one the page shows) in Downloads, shows it there, and says its name */
export function showReport() {
    if (report === null) throw new Error("There's no report yet");
    const name = `medal-logs-${stamp()}.txt`, usual = join(homedir(), "Downloads");
    let folder = app.getPath("downloads");
    // (a Linux desktop without a downloads folder set has the home folder as one)
    if (!existsSync(folder) || folder === homedir() && existsSync(usual)) folder = usual;
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, name), report);
    shell.showItemInFolder(join(folder, name));
    return name;
}
