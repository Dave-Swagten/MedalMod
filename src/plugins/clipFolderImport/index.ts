import definePlugin from "../../shared/definePlugin.ts";

// Medal's own bridge to its main process (exposed by Medal's preload)
declare const MedalIPC: any;

const VIDEO = /\.(mp4|mkv|mov|webm)$/i;

/** Resolves once the file's size stops changing, i.e. the recorder has finished writing it */
export async function waitUntilWritten(file: string, size: (file: string) => Promise<number>, intervalMs = 1000) {
    let last = -1;
    for (;;) {
        const now = await size(file);
        if (now > 0 && now === last) return;
        last = now;
        await new Promise(r => setTimeout(r, intervalMs));
    }
}

/**
 * gpu-screen-recorder's names, "Fortnite - 2026-12-03 21-45-04" (also with "_" before the time), to the game and
 * the local time they were recorded; null for any other name
 */
export function parseRecorderName(name: string): { gameName: string; createdAt: number; } | null {
    const m = name.match(/^(.+) - (\d{4})-(\d\d)-(\d\d)[ _](\d\d)-(\d\d)-(\d\d)$/);
    if (!m) return null;
    const [y, mo, d, h, mi, s] = m.slice(2).map(Number);
    const date = new Date(y, mo - 1, d, h, mi, s);
    // Date rolls impossible dates over (Feb 30 -> Mar 2); those are not a recorder's
    if (date.getMonth() !== mo - 1 || date.getDate() !== d || h > 23 || mi > 59 || s > 59) return null;
    return { gameName: m[1].trim(), createdAt: date.getTime() };
}

/** Where Medal keeps its own files, in the folder set under PC Storage */
const MEDAL_FOLDERS = ["Clips", "Imports", "Edits", "Reels", "Thumbnails", "Temp", "Video-Editor"];

/**
 * Whether a folder is one Medal keeps its own files in. Medal puts a copy of everything it imports in Imports, so
 * watching that would import Medal's copies again and delete them from the library.
 */
export function isMedalsOwnFolder(folder: string, clipFolder: string) {
    // Windows' paths come with either slash, and ignore case; a Linux folder that only differs in case is refused too
    const parts = (path: string) => path.toLowerCase().split(/[\\/]+/).filter(Boolean);
    const inside = parts(folder), root = parts(clipFolder);
    return root.length > 0 && root.every((part, i) => part === inside[i])
        && MEDAL_FOLDERS.some(name => name.toLowerCase() === inside[root.length]);
}

/** Watches the folder in the settings instead of the one before; set once the native code has started */
let watchFolder: (() => void) | undefined;

// Medal's import reads a game and time only from names like its own clips' (MedalTV<Game><YYYYMMDDhhmmss>), in a
// function of main.min.js that gets the file's name without extension as `t`. This makes it ask us first;
// Medal then looks the game up by name itself (signed in, as when it imports its own clips).
const NAME_PARSER = /(function \w+\(e\)\{const t=\w+\.default\.basename\(e,\w+\.default\.extname\(e\)\);)(if\(!t\.startsWith\(\w+\)\)return null;)/;
const PARSE_HOOK = "__medalModParseClipName";

/** Medal's main.min.js with its clip-name parser trying PARSE_HOOK first; unchanged if Medal changed the parser */
export function patchNameParser(code: string) {
    return code.replace(NAME_PARSER, `$1{const c=globalThis.${PARSE_HOOK}?.(t);if(c)return c}$2`);
}

// Medal's library import (the same one as dragging files in) is the main-process handler for
// "contents:fileImport"; we grab it as Medal registers it and feed it every new video in the folder.
// Files named like Medal's own clips (MedalTV<Game><YYYYMMDDhhmmss>-x.mp4) or gpu-screen-recorder's
// (<Game> - YYYY-MM-DD HH-MM-SS.mp4) also get their game and date.
export default definePlugin({
    name: "ClipFolderImport",
    description: "Adds every video saved into a folder to your Medal library, e.g. clips from gpu-screen-recorder or OBS",
    options: {
        folder: {
            type: "folder",
            label: "Folder to watch",
            description: "Where your recorder saves its videos. New ones are added to your library; ones already in it are left alone",
            placeholder: "MedalImport in Videos",
            default: "",
            async check(folder) {
                const clipFolder = await MedalIPC.getSetting("ClipFolder");
                if (isMedalsOwnFolder(folder, String(clipFolder ?? ""))) return "Medal keeps its own clips here. Pick the folder your recorder saves to.";
            },
            onChange() {
                // turned off, or waiting for a restart: it's read when the native code starts
                const plugin = MedalMod.plugins.ClipFolderImport;
                if (!MedalMod.isEnabled(plugin)) return;
                plugin.native!.folderChanged!().catch((e: unknown) => console.error("[MedalMod] ClipFolderImport could not watch the new folder", e));
            },
        },
        deleteAfterImport: {
            type: "boolean",
            label: "Delete from the folder after importing",
            description: "Medal keeps its own copy in its Imports folder. Files Medal skips or fails to import are kept",
            default: true,
        },
        detectGame: {
            type: "boolean",
            label: "Detect the game from the file name",
            description: "For gpu-screen-recorder's names, like \"Fortnite - 2026-12-03 21-45-04.mp4\". Medal looks the game up by its name; if it finds none, the clip goes under Imported",
            default: true,
        },
    },
    native: {
        start() {
            // required here, not at the top: plugin files are bundled into the window too
            const { app, ipcMain } = require("electron") as typeof import("electron");
            const fs = require("fs") as typeof import("fs");
            const path = require("path") as typeof import("path");

            // resolves with the paths Medal imported; files it skipped (e.g. a clip of the same name is already in
            // the library) or failed to import are left out
            let importFiles: ((paths: string[]) => Promise<string[]>) | undefined;
            const handle = ipcMain.handle.bind(ipcMain);
            ipcMain.handle = (channel, listener) => {
                if (channel === "contents:fileImport")
                    importFiles = paths => Promise.resolve(listener({} as Electron.IpcMainInvokeEvent, paths, { importSource: "drop" }));
                return handle(channel, listener);
            };

            // nativePlugins.ts gives native code `this.settings`; definePlugin's types don't know about it
            const { settings } = this as unknown as { settings: { folder: string; deleteAfterImport: boolean; detectGame: boolean; }; };

            // this runs before Medal's main.min.js is loaded, so it can be edited as it compiles
            const Module = require("module") as typeof import("module") & { prototype: { _compile(code: string, file: string): unknown; }; };
            const compile = Module.prototype._compile;
            Module.prototype._compile = function (code, file) {
                if (file.endsWith(path.join("_app.asar", "main.min.js"))) {
                    const patched = patchNameParser(code);
                    if (patched === code) console.warn("[MedalMod] ClipFolderImport: Medal changed how it reads clip names; clips won't get their game from the name");
                    code = patched;
                }
                return compile.call(this, code, file);
            };
            // the setting is read per file, so turning it off applies without a restart
            (globalThis as any)[PARSE_HOOK] = (name: string) => settings.detectGame ? parseRecorderName(name) : null;

            /** null when it's gone, or can't be read right now (Windows locks files) */
            const sizeOf = (file: string) => { try { return fs.statSync(file).size; } catch { return null; } };

            const pending = new Set<string>();
            let watcher: import("fs").FSWatcher | undefined;
            watchFolder = () => {
                const folder = settings.folder || path.join(app.getPath("videos"), "MedalImport");
                fs.mkdirSync(folder, { recursive: true });
                // Videos that are there already stay. Windows also reports a file that's only opened, so they're told
                // apart by size: one that still grows is being recorded right now.
                const already = new Map(fs.readdirSync(folder).filter(f => VIDEO.test(f)).map(f => [f, sizeOf(path.join(folder, f))]));
                const next = fs.watch(folder, (_, name) => {
                    if (!name || !VIDEO.test(name)) return;
                    const size = sizeOf(path.join(folder, name));
                    if (already.has(name) && already.get(name) === size) return;
                    already.delete(name);
                    if (size !== null) importFile(path.join(folder, name));
                });
                // without a listener, a folder that goes away (a drive that's unplugged) would crash Medal
                next.on("error", e => console.error(`[MedalMod] ClipFolderImport can't watch ${folder} any more`, e));
                watcher?.close();
                watcher = next;
                console.log(`[MedalMod] ClipFolderImport watching ${folder}`);
            };
            const importFile = (file: string) => {
                if (pending.has(file)) return;
                pending.add(file);
                waitUntilWritten(file, async f => (await fs.promises.stat(f)).size)
                    .then(() => {
                        if (!importFiles) throw new Error("Medal's import handler was not registered");
                        return importFiles([file]);
                    })
                    .then(async imported => {
                        if (!imported?.includes(file)) return console.log(`[MedalMod] ClipFolderImport: Medal skipped ${file}`);
                        console.log(`[MedalMod] ClipFolderImport imported ${file}`);
                        // read at import time (settings come from disk), so the toggle applies without a restart
                        if (settings.deleteAfterImport) {
                            await fs.promises.unlink(file).then(
                                () => console.log(`[MedalMod] ClipFolderImport deleted ${file}; Medal keeps its own copy`),
                                e => console.error(`[MedalMod] ClipFolderImport imported ${file} but could not delete it`, e));
                        }
                    })
                    .catch(e => console.error(`[MedalMod] ClipFolderImport could not import ${file}`, e))
                    .finally(() => pending.delete(file));
            };
            watchFolder();
        },
        /** Called from the window when another folder is picked */
        folderChanged() {
            watchFolder?.();
        },
    },
});
