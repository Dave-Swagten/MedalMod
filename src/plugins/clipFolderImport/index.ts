import definePlugin from "../../shared/definePlugin.ts";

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

// Medal's library import (the same one as dragging files in) is the main-process handler for
// "contents:fileImport"; we grab it as Medal registers it and feed it every new video in the folder.
// Files named like Medal's own clips (MedalTV<Game><YYYYMMDDhhmmss>-x.mp4) also get their game and date.
export default definePlugin({
    name: "ClipFolderImport",
    description: "Adds every video saved into a folder to your Medal library, e.g. clips from gpu-screen-recorder or OBS",
    options: {
        folder: {
            type: "string",
            label: "Folder to watch",
            description: "Leave empty for a \"MedalImport\" folder in your Videos folder",
            placeholder: "/home/you/Videos/MedalImport",
            default: "",
            restartNeeded: true,
        },
        deleteAfterImport: {
            type: "boolean",
            label: "Delete from the folder after importing",
            description: "Medal keeps its own copy in its Imports folder. Files Medal skips or fails to import are kept",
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
            const { settings } = this as unknown as { settings: { folder: string; deleteAfterImport: boolean; }; };
            const folder = settings.folder || path.join(app.getPath("videos"), "MedalImport");
            fs.mkdirSync(folder, { recursive: true });
            console.log(`[MedalMod] ClipFolderImport watching ${folder}`);

            const pending = new Set<string>();
            fs.watch(folder, (_, name) => {
                if (!name || !VIDEO.test(name)) return;
                const file = path.join(folder, name);
                if (pending.has(file) || !fs.existsSync(file)) return;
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
            });
        },
    },
});
