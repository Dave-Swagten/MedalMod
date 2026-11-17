import { spawn } from "child_process";
import { existsSync } from "fs";

import { PATCHER_EXE } from "./paths.ts";

/**
 * Medal updates through Velopack, which replaces the whole `current` folder and with it our loader.
 * Instead of letting Velopack restart a vanilla Medal, we apply without restart and hand over to
 * MedalModPatcher.exe, which waits for the update to finish, repairs MedalMod, then starts Medal.
 * `velopack` must be Medal's own copy, so Medal later require()s these same patched classes.
 */
export function hookUpdates(velopack: any) {
    const { VelopackApp, UpdateManager } = velopack;

    // Velopack would apply an already downloaded update at startup and restart vanilla.
    // Medal's StartupUpdateGate applies pending updates itself, through the hook below.
    const run = VelopackApp.prototype.run;
    VelopackApp.prototype.run = function (this: any) {
        this._autoApply = false;
        return run.call(this);
    };

    const apply = UpdateManager.prototype.waitExitThenApplyUpdate;
    UpdateManager.prototype.waitExitThenApplyUpdate = function (this: any, update: unknown, silent = false, restart = true, restartArgs: string[] = []) {
        if (!existsSync(PATCHER_EXE)) {
            console.warn("[MedalMod] MedalModPatcher.exe not found, Medal will update without MedalMod");
            return apply.call(this, update, silent, restart, restartArgs);
        }
        const result = apply.call(this, update, silent, false, restartArgs);
        console.log("[MedalMod] Medal is updating, MedalModPatcher will repair after the update");
        spawn(PATCHER_EXE, ["--repair", "--wait", ...(restart ? ["--launch", ...restartArgs] : [])], { detached: true, stdio: "ignore" }).unref();
        return result;
    };
}
