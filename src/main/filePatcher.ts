import { protocol } from "electron";

import { isEnabled } from "../shared/definePlugin.ts";
import { applyPatches, type PluginPatch } from "../shared/patches.ts";
import plugins from "../plugins/index.ts";
import { readSettings } from "./paths.ts";
import { userPlugins } from "./userPlugins.ts";

// Medal's renderer JS lives in _app.asar (renamed by the patcher) as plain ES modules
const PATCHABLE = /app\.asar\/(?:renderer\.min\.js|chunks\/renderer-[^/]+\.js)$/;

const settings = readSettings();

const patches: PluginPatch[] = [...plugins, ...userPlugins]
    .filter(p => isEnabled(p, settings))
    .flatMap(p => (p.patches ?? []).map(patch => ({ ...patch, plugin: p.name })));

/** plugin name -> matches that no longer fit this Medal version; shown on the Plugins page */
export const patchFailures: Record<string, string[]> = {};

type Handler = Parameters<typeof protocol.handle>[1];

function wrap(handler: Handler): Handler {
    return async req => {
        const res = await handler(req);
        const path = decodeURIComponent(new URL(req.url).pathname);
        if (!res.ok || !PATCHABLE.test(path)) return res;

        const { code, patchedBy, failed } = applyPatches(await res.text(), patches);
        if (patchedBy.length) console.log(`[MedalMod] Patched ${path.slice(path.lastIndexOf("/") + 1)} (${patchedBy.join(", ")})`);
        for (const { plugin, match } of failed) (patchFailures[plugin] ??= []).push(match);

        const headers = new Headers(res.headers);
        headers.delete("content-length");
        return new Response(code, { status: res.status, statusText: res.statusText, headers });
    };
}

// Medal registers its own file:// handler; wrap it so every JS response goes through our patches.
// Electron's `protocol` export is a Proxy onto the default session, so assigning to it does nothing;
// index.ts hands Medal this proxy instead.
// shortcut: relies on Medal calling protocol.handle("file"); if it stops, register our own handler with net.fetch(..., { bypassCustomProtocolHandlers: true })
export const patchedProtocol = new Proxy(protocol, {
    get(target, prop) {
        if (prop === "handle") return (scheme: string, handler: Handler) => target.handle(scheme, scheme === "file" ? wrap(handler) : handler);
        return Reflect.get(target, prop);
    },
});
