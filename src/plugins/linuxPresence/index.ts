import definePlugin from "../../shared/definePlugin.ts";

export const REPO_URL = "https://github.com/Dave-Swagten/Medaltv-Linux";
const BUTTON = { label: "Get Medal on Linux", url: REPO_URL };
const HOOK = "__medalModLinuxPresence";

/** What Medal sends Discord (the parts we change); Medal's state reads "with Medal" */
interface Activity {
    state?: string;
    smallImageText?: string;
    /** Where clicking the big (game) and small (Medal) icons goes */
    largeImageUrl?: string;
    smallImageUrl?: string;
    buttons?: { label: string; url: string; }[];
    [key: string]: unknown;
}

/**
 * Medal's Discord activity with "on Linux" added, a button to Medaltv-Linux in place of "Download Medal", and the
 * game and Medal icons linking there too. Discord shows at most two buttons; Medal's other one, "Follow on Medal", stays.
 */
export function onLinux<T extends Activity>(activity: T, { button = true, iconLinks = true } = {}): T {
    const out: T = { ...activity };
    if (out.state && !/linux/i.test(out.state)) out.state = `${out.state} on Linux`;
    if (out.smallImageText === "Medal") out.smallImageText = "Medal on Linux";
    if (iconLinks) {
        out.largeImageUrl = REPO_URL;
        out.smallImageUrl = REPO_URL;
    }
    if (button) {
        const buttons = [...(out.buttons ?? [])].filter(b => b.url !== REPO_URL);
        const i = buttons.findIndex(b => /download/i.test(b.label));
        if (i >= 0) buttons[i] = BUTTON;
        else if (buttons.length < 2) buttons.push(BUTTON);
        else buttons[1] = BUTTON;
        out.buttons = buttons;
    }
    return out;
}

// Medal's DiscordBridge sends every activity through `this.setActivity=async e=>{const t=this.connection.rpcUser;...`
// in main.min.js; this makes it ask us first.
const SET_ACTIVITY = /(this\.setActivity=async (\w+)=>\{)(const \w+=this\.connection\.rpcUser;)/;

/** Medal's main.min.js passing each activity through HOOK; unchanged if Medal changed that code */
export function patchSetActivity(code: string) {
    return code.replace(SET_ACTIVITY, `$1$2=globalThis.${HOOK}?.($2)??$2;$3`);
}

export default definePlugin({
    name: "LinuxPresence",
    description: "Your Discord status says you're using Medal on Linux, with a button to Medaltv-Linux",
    enabledByDefault: true,
    platforms: ["linux"],
    options: {
        button: {
            type: "boolean",
            label: "\"Get Medal on Linux\" button",
            description: "In place of Medal's \"Download Medal\" button. Discord doesn't show you your own buttons, only others see them",
            default: true,
        },
        iconLinks: {
            type: "boolean",
            label: "Icons link to Medaltv-Linux",
            description: "Clicking the game's picture or the Medal icon in your status opens Medaltv-Linux instead of Medal's site",
            default: true,
        },
    },
    native: {
        start() {
            const path = require("path") as typeof import("path");
            const { settings } = this as unknown as { settings: { button: boolean; iconLinks: boolean; }; };

            // runs before Medal's main.min.js is loaded, so it can be edited as it compiles
            const Module = require("module") as typeof import("module") & { prototype: { _compile(code: string, file: string): unknown; }; };
            const compile = Module.prototype._compile;
            Module.prototype._compile = function (code, file) {
                if (file.endsWith(path.join("_app.asar", "main.min.js"))) {
                    const patched = patchSetActivity(code);
                    if (patched === code) console.warn("[MedalMod] LinuxPresence: Medal changed how it sets the Discord status; it stays Medal's own");
                    code = patched;
                }
                return compile.call(this, code, file);
            };
            // settings are read per update, so turning the button off applies the next time the status changes
            (globalThis as any)[HOOK] = (activity: Activity) => {
                try {
                    return onLinux(activity, { button: settings.button, iconLinks: settings.iconLinks });
                } catch (e) {
                    console.error("[MedalMod] LinuxPresence failed; sending Medal's own status", e);
                    return activity;
                }
            };
        },
    },
});
