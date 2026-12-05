// Keeps MedalMod up to date on Windows: checks GitHub's latest release, downloads it in the background
// and swaps it into %APPDATA%\MedalMod\dist, which the loader reads on the next start.
// On Linux, medaltv-linux updates MedalMod itself before Medal starts.
import { BrowserWindow, net, Notification } from "electron";
import { join, resolve } from "path";

import { IPC, type ReleaseNotes, type ReleaseProject, type UpdateState } from "../shared/ipc.ts";
import { DATA_DIR, PATCHER_EXE, readSettings } from "./paths.ts";
import { isNewer, parseVersion, readZip, replaceDist, replaceFile, verifyChecksums } from "./updateFiles.ts";

const RELEASES = "https://api.github.com/repos/Dave-Swagten/MedalMod/releases/latest";
const CHECK_EVERY = 6 * 60 * 60 * 1000;

let state: UpdateState = { status: "idle" };
let busy = false;
let notified = "";

/** Why this copy of MedalMod can't update itself, or null when it can */
function unsupported(): string | null {
    if (process.platform === "linux") return "medaltv-linux keeps MedalMod up to date each time Medal starts.";
    if (process.platform !== "win32") return "Updates aren't available on this system.";
    if (!parseVersion(MEDALMOD_VERSION)) return "This is a development build, so it doesn't update itself.";
    const installed = resolve(DATA_DIR, "dist").toLowerCase();
    if (resolve(__dirname).toLowerCase() !== installed) return "MedalMod is loaded from a development folder, so it doesn't update itself.";
    return null;
}

const autoUpdate = () => readSettings().autoUpdate ?? true;

function setState(next: UpdateState) {
    state = next;
    for (const w of BrowserWindow.getAllWindows()) w.webContents.send(IPC.UPDATE_STATE_CHANGED, state);
}

function notify(title: string, body: string) {
    if (!Notification.isSupported()) return;
    const n = new Notification({ title, body });
    n.on("click", () => {
        const w = BrowserWindow.getAllWindows().find(w => !w.isDestroyed());
        if (!w) return;
        if (w.isMinimized()) w.restore();
        w.show();
        w.focus();
        w.webContents.send(IPC.OPEN_OVERVIEW);
    });
    n.show();
}

async function get(url: string, accept: string) {
    const res = await net.fetch(url, { headers: { "User-Agent": "MedalMod-updater", Accept: accept } });
    if (!res.ok) throw new Error(`${url} answered ${res.status}`);
    return res;
}

interface Release { tag_name: string; assets: { name: string; browser_download_url: string; }[]; }

async function latestRelease(): Promise<Release> {
    return (await get(RELEASES, "application/vnd.github+json")).json() as Promise<Release>;
}

async function install(release: Release) {
    const asset = (name: string) => {
        const a = release.assets.find(a => a.name === name);
        if (!a) throw new Error(`release ${release.tag_name} has no ${name}`);
        return a.browser_download_url;
    };
    const download = async (name: string) => Buffer.from(await (await get(asset(name), "application/octet-stream")).arrayBuffer());

    const [zip, exe, sums] = await Promise.all([download("medalmod-dist.zip"), download("MedalModPatcher.exe"), download("SHA256SUMS")]);
    verifyChecksums(sums.toString("utf8"), { "medalmod-dist.zip": zip, "MedalModPatcher.exe": exe });
    if (exe.length < 2 || exe.toString("latin1", 0, 2) !== "MZ") throw new Error("the downloaded MedalModPatcher.exe is not a program");
    const files = readZip(zip);

    // the patcher first: after a Medal update it puts its own copy of MedalMod back, which must be this one
    replaceFile(PATCHER_EXE, exe);
    replaceDist(join(DATA_DIR, "dist"), files);
}

/** Checks for a new release; downloads it too when `download` is set or automatic updates are on */
export async function checkForUpdates(download = autoUpdate()) {
    const reason = unsupported();
    if (reason) return setState({ status: "unsupported", reason });
    // once a new version is in place, only a restart changes anything
    if (busy || state.status === "ready") return;
    busy = true;
    const previous = state;
    try {
        if (previous.status !== "available") setState({ status: "checking" });
        const release = await latestRelease();
        const version = release.tag_name;
        if (!isNewer(version, MEDALMOD_VERSION)) return setState({ status: "latest", checkedAt: Date.now() });

        if (!download) {
            setState({ status: "available", version });
            if (notified !== version) {
                notified = version;
                notify("MedalMod update available", `MedalMod ${version} is out. Update it on Medal's Settings > MedalMod page.`);
            }
            return;
        }
        setState({ status: "downloading", version });
        await install(release);
        setState({ status: "ready", version });
        notify("MedalMod update ready", `MedalMod ${version} is downloaded. Restart Medal to finish updating.`);
    } catch (e) {
        console.error("[MedalMod] Update failed", e);
        setState({ status: "error", error: e instanceof Error ? e.message : String(e) });
    } finally {
        busy = false;
    }
}

export const getUpdateState = () => state;

const RELEASE_LISTS: Record<ReleaseProject, string> = {
    "medalmod": "https://api.github.com/repos/Dave-Swagten/MedalMod/releases?per_page=15",
    "medaltv-linux": "https://api.github.com/repos/Dave-Swagten/Medaltv-Linux/releases?per_page=15",
};
const releaseCache: Partial<Record<ReleaseProject, { at: number; list: ReleaseNotes[]; }>> = {};

/** A project's recent releases for the changelog; fetched at most once an hour */
export async function getReleases(project: ReleaseProject = "medalmod"): Promise<ReleaseNotes[]> {
    const url = RELEASE_LISTS[project];
    if (!url) throw new Error(`No releases for ${project}`);
    const releases = releaseCache[project];
    if (releases && Date.now() - releases.at < 60 * 60 * 1000) return releases.list;
    try {
        const list = await (await get(url, "application/vnd.github+json")).json() as any[];
        releaseCache[project] = {
            at: Date.now(),
            list: list.filter(r => !r.draft && !r.prerelease).map(r => ({
                version: String(r.tag_name).replace(/^v/, ""),
                name: r.name || r.tag_name,
                date: r.published_at,
                body: r.body ?? "",
                url: r.html_url,
            })),
        };
        return releaseCache[project]!.list;
    } catch (e) {
        // offline: show what we had, or let the page say it couldn't load
        if (releases) return releases.list;
        throw e;
    }
}

export function startUpdater() {
    const reason = unsupported();
    if (reason) {
        state = { status: "unsupported", reason };
        return;
    }
    // give Medal time to start before downloading anything
    setTimeout(() => checkForUpdates(), 15_000).unref();
    setInterval(() => checkForUpdates(), CHECK_EVERY).unref();
}
