// Restarts Medal. On Linux, medaltv-linux starts Medal through a launcher that first runs its installer with
// --update, which is how Medal, MedalMod and medaltv-linux get updated. Electron's app.relaunch() starts the Medal
// binary directly and would skip that, so there we run the installer's update first, then start Medal.
import { app } from "electron";
import { existsSync, readFileSync } from "fs";
import { dirname, join } from "path";

/** medaltv-linux's installer, next to Medal's folder: <data>/app/medal and <data>/installer/install.sh */
function medaltvInstaller() {
    if (process.platform !== "linux") return null;
    const installer = join(dirname(dirname(process.execPath)), "installer", "install.sh");
    return existsSync(installer) ? installer : null;
}

/** The medaltv-linux version that installed Medal (v1.2.3, or git's v1.2.3-4-gabc for a clone), or null */
export function medaltvLinuxVersion() {
    const installer = medaltvInstaller();
    if (!installer) return null;
    try {
        return readFileSync(join(dirname(installer), "VERSION"), "utf8").trim() || null;
    } catch {
        return null;
    }
}

export function relaunch() {
    const installer = medaltvInstaller();
    // the same arguments Medal was started with, minus --hidden: you asked for the restart, so show the window
    const args = process.argv.slice(1).filter(a => a !== "--hidden");
    if (process.platform === "linux" && process.env.MEDALTV_LAUNCHER) {
        // medaltv-linux restarts Medal through its launcher then, which updates, and saves the new Medal's logs
        app.relaunch({ args });
    } else if (installer) {
        app.relaunch({
            execPath: "/bin/sh",
            args: [
                "-c",
                '"$0" --update || echo "medaltv: update failed, starting the installed version" >&2; exec "$@"',
                installer,
                process.execPath,
                ...args,
            ],
        });
    } else {
        app.relaunch();
    }
    app.exit(0);
}
