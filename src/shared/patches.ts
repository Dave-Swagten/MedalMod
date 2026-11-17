// Ported from Vencord (src/utils/patches.ts, src/webpack/patchWebpack.ts), GPL-3.0-or-later.

export interface PatchReplacement {
    match: string | RegExp;
    replace: string;
}

export interface Patch {
    /** String or RegExp that identifies the one file this patch targets */
    find: string | RegExp;
    replacement: PatchReplacement | PatchReplacement[];
    /** Undo every replacement of this patch if any one of them has no effect */
    group?: boolean;
}

export interface PluginPatch extends Patch {
    plugin: string;
}

const IDENT = String.raw`(?:[A-Za-z_$][\w$]*)`;

/** Expands `\i` into a regex that matches a minified identifier */
export function canonicalizeMatch<T extends string | RegExp>(match: T): T {
    if (typeof match === "string") return match;
    const source = match.source.replaceAll(/(\\*)\\i/g, (m, escapes: string) =>
        escapes.length % 2 === 0 ? escapes + IDENT : m
    );
    return new RegExp(source, match.flags) as T;
}

/** Replaces `$self` with a reference to the plugin object in the renderer */
export function canonicalizeReplace(replace: string, plugin: string) {
    return replace.replaceAll("$self", `MedalMod.plugins[${JSON.stringify(plugin)}]`);
}

export function applyPatches(code: string, patches: PluginPatch[], logger: Pick<Console, "warn"> = console) {
    const patchedBy: string[] = [];
    /** Replacements whose file was found but whose match no longer fits, e.g. after a Medal update */
    const failed: { plugin: string; match: string; }[] = [];

    for (const patch of patches) {
        const { find } = patch;
        if (find instanceof RegExp) find.lastIndex = 0;
        if (typeof find === "string" ? !code.includes(find) : !find.test(code)) continue;

        const before = code;
        let undo = false;

        for (const { match, replace } of [patch.replacement].flat()) {
            const next = code.replace(canonicalizeMatch(match), canonicalizeReplace(replace, patch.plugin));
            if (next === code) {
                logger.warn(`[MedalMod] Patch by ${patch.plugin} had no effect: ${match}`);
                failed.push({ plugin: patch.plugin, match: String(match) });
                if (patch.group) {
                    logger.warn(`[MedalMod] Undoing patch group ${find} by ${patch.plugin}`);
                    undo = true;
                    break;
                }
                continue;
            }
            code = next;
        }

        if (undo) code = before;
        else if (code !== before && !patchedBy.includes(patch.plugin)) patchedBy.push(patch.plugin);
    }

    return { code, patchedBy, failed };
}
