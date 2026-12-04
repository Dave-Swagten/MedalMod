import definePlugin from "../../shared/definePlugin.ts";

/**
 * Where Medal sends usage data, by host (a host also covers its subdomains). Found in Medal's code:
 * Amplitude (analytics and session replay; Medal's main process sends it through its own proxy), Sentry (crash reports, Medal's own and hCaptcha's on the sign-in page)
 * and LaunchDarkly's event uploads. LaunchDarkly itself stays reachable: Medal reads its feature flags from it.
 */
export const TELEMETRY_HOSTS = [
    "amplitude.com",
    "ampltd2.medal.tv",
    "sentry.medal.tv",
    "sentry.io",
    "sentry-cdn.com",
    "sentry.hcaptcha.com",
    "events.launchdarkly.com",
];

export function isTelemetry(url: string, hosts = TELEMETRY_HOSTS) {
    let host: string;
    try {
        host = new URL(url).hostname.toLowerCase();
    } catch {
        return false;
    }
    return hosts.some(h => host === h || host.endsWith("." + h));
}

/** Chrome-style URL patterns ("*://*.medal.tv/*") as a test, for listeners that were given a filter */
export function matchesFilter(url: string, patterns: string[] | undefined) {
    if (!patterns?.length) return true;
    return patterns.some(p => {
        if (p === "<all_urls>") return true;
        const re = p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*");
        // "*.medal.tv" also means medal.tv itself
        return new RegExp(`^${re.replace("://.*\\.", "://(.*\\.)?")}$`).test(url);
    });
}

type Listener = (details: { url: string; }, callback: (response: { cancel?: boolean; }) => void) => void;

export default definePlugin({
    name: "NoTelemetry",
    description: "Stops Medal sending analytics, session recordings and crash reports (Amplitude, Sentry, LaunchDarkly events)",
    enabledByDefault: true,
    native: {
        start() {
            // required here, not at the top: plugin files are bundled into the window too
            const { app } = require("electron") as typeof import("electron");
            const blocked = (url: string) => {
                if (!isTelemetry(url)) return false;
                console.log(`[MedalMod] NoTelemetry blocked ${url.split("?")[0]}`);
                return true;
            };

            // Medal's window and its main process (Sentry sends through Electron's net) go through a session.
            // A session has one request listener, so ours runs first and hands everything else on to Medal's.
            const guarded = new WeakSet<object>();
            const guard = (session: Electron.Session) => {
                const { webRequest } = session;
                if (guarded.has(webRequest)) return;
                guarded.add(webRequest);
                const set = webRequest.onBeforeRequest.bind(webRequest) as (listener: Listener) => void;
                let theirs: { filter?: string[]; listener: Listener; } | null = null;
                (webRequest as any).onBeforeRequest = (a: any, b?: any) => {
                    theirs = typeof a === "function" ? { listener: a } : b ? { filter: a?.urls, listener: b } : null;
                };
                set((details, callback) => {
                    if (blocked(details.url)) callback({ cancel: true });
                    else if (theirs && matchesFilter(details.url, theirs.filter)) theirs.listener(details, callback);
                    else callback({});
                });
            };
            app.whenReady().then(() => guard(require("electron").session.defaultSession));
            app.on("session-created", guard);

            // Node's own requests (analytics from Medal's main process) skip sessions
            for (const mod of [require("http"), require("https")] as Record<string, any>[]) {
                for (const fn of ["request", "get"]) {
                    const original = mod[fn];
                    mod[fn] = function (...args: any[]) {
                        const req = original.apply(this, args);
                        const target = args[0] instanceof URL || typeof args[0] === "string"
                            ? String(args[0])
                            : `https://${args[0]?.hostname ?? args[0]?.host ?? ""}/`;
                        if (blocked(target)) req.destroy(new Error("Blocked by MedalMod's NoTelemetry"));
                        return req;
                    };
                }
            }
            const fetch = globalThis.fetch;
            if (fetch) {
                globalThis.fetch = (input: any, init?: any) => {
                    const url = typeof input === "string" || input instanceof URL ? String(input) : input?.url;
                    return url && blocked(url) ? Promise.reject(new TypeError("Blocked by MedalMod's NoTelemetry")) : fetch(input, init);
                };
            }
        },
    },
});
