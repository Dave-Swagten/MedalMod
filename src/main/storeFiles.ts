// The parts of the plugin store that touch files, without Electron, so they can be tested on their own.
import { createHash } from "crypto";
import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "fs";
import { join } from "path";

import { type InstalledInfo, pluginFileName, type StorePlugin, type StoreState } from "../shared/store.ts";

const sha256 = (data: Buffer) => createHash("sha256").update(data).digest("hex");

/** Writes a file so it's either all there or not changed at all */
function writeAtomic(file: string, data: Buffer | string) {
    const tmp = `${file}.${process.pid}.tmp`;
    writeFileSync(tmp, data);
    renameSync(tmp, file);
}

export const stateFile = (dataDir: string) => join(dataDir, "store.json");

export function readState(dataDir: string): StoreState {
    try {
        const state = JSON.parse(readFileSync(stateFile(dataDir), "utf8"));
        if (state && typeof state.plugins === "object" && state.plugins) return state;
    } catch { }
    return { plugins: {} };
}

const writeState = (dataDir: string, state: StoreState) => writeAtomic(stateFile(dataDir), JSON.stringify(state, null, 4));

/**
 * Checks a downloaded plugin against the store's index. Throws when it doesn't match, so a broken or tampered
 * download is never installed.
 */
export function verifyPlugin(entry: StorePlugin, data: Buffer) {
    if (data.length !== entry.size) throw new Error(`${entry.name} didn't download completely (${data.length} of ${entry.size} bytes)`);
    if (sha256(data) !== entry.sha256) throw new Error(`${entry.name} failed its checksum, so it wasn't installed`);
    try {
        new Function("definePlugin", "require", data.toString("utf8"));
    } catch (e) {
        throw new Error(`${entry.name} has a syntax error: ${e instanceof Error ? e.message : e}`);
    }
}

/**
 * Saves a verified plugin into the plugins folder and records it. Refuses to overwrite a file of the same name that
 * the user put there themselves.
 */
export function installPlugin(pluginsDir: string, dataDir: string, entry: StorePlugin, data: Buffer) {
    verifyPlugin(entry, data);
    const file = pluginFileName(entry.name);
    const state = readState(dataDir);
    if (existsSync(join(pluginsDir, file)) && !state.plugins[entry.name]) {
        throw new Error(`Your plugins folder already has a ${file} that didn't come from the store. Remove it first to install ${entry.name}.`);
    }
    writeAtomic(join(pluginsDir, file), data);
    state.plugins[entry.name] = { version: entry.version, sha256: entry.sha256, file, installedAt: new Date().toISOString() };
    writeState(dataDir, state);
}

/** Deletes a plugin installed from the store; files the store didn't put there are never touched */
export function uninstallPlugin(pluginsDir: string, dataDir: string, name: string) {
    const state = readState(dataDir);
    const installed = state.plugins[name];
    if (!installed) throw new Error(`${name} wasn't installed from the store`);
    // the recorded name, checked again: store.json is a file the user (or anything else) could edit
    rmSync(join(pluginsDir, pluginFileName(name)), { force: true });
    delete state.plugins[name];
    writeState(dataDir, state);
}

/** Every plugin installed from the store, and whether its file is still the one that was installed */
export function installedPlugins(pluginsDir: string, dataDir: string): Record<string, InstalledInfo> {
    const state = readState(dataDir);
    return Object.fromEntries(Object.entries(state.plugins).map(([name, p]) => {
        let missing = false, modified = false;
        try {
            modified = sha256(readFileSync(join(pluginsDir, pluginFileName(name)))) !== p.sha256;
        } catch {
            missing = true;
        }
        return [name, { ...p, missing, modified }];
    }));
}
