// What check-medal.mjs checks, apart from it so it can be tested without Medal.
import { closeSync, openSync, readSync } from "node:fs";
import ts from "typescript";

import { applyPatches, type Patch } from "../src/shared/patches.ts";

/** The files MedalMod patches (PATCHABLE in src/main/filePatcher.ts) */
const PATCHABLE = /^(?:renderer\.min\.js|chunks\/renderer-[^/]+\.js)$/;

interface AsarEntry {
    size?: number;
    offset?: string;
    unpacked?: boolean;
    files?: Record<string, AsarEntry>;
}

/** The code of Medal's window, by file name, straight out of its app.asar */
export function readInterface(asar: string): Map<string, string> {
    const fd = openSync(asar, "r");
    try {
        const bytes = (at: number, size: number) => {
            const out = Buffer.alloc(size);
            if (readSync(fd, out, 0, size, at) !== size) throw new Error(`${asar} is cut short`);
            return out;
        };
        // four sizes, then the list of files as JSON, then the files themselves
        const sizes = bytes(0, 16);
        const root: AsarEntry = JSON.parse(bytes(16, sizes.readUInt32LE(12)).toString());
        const start = 8 + sizes.readUInt32LE(4);

        const files = new Map<string, string>();
        const walk = (dir: AsarEntry, prefix: string) => {
            for (const [name, entry] of Object.entries(dir.files ?? {})) {
                const path = prefix + name;
                if (entry.files) walk(entry, path + "/");
                else if (PATCHABLE.test(path) && !entry.unpacked) files.set(path, bytes(start + Number(entry.offset), entry.size!).toString());
            }
        };
        walk(root, "");
        return files;
    } finally {
        closeSync(fd);
    }
}

export interface PatchingPlugin {
    name: string;
    patches?: Patch[];
}

/**
 * Applies every plugin's patches as MedalMod does in Medal, and lists the ones that don't fit. Unlike MedalMod, which
 * only sees the files Medal has loaded so far, this also finds patches whose file is gone altogether.
 */
export function checkPatches(plugins: PatchingPlugin[], files: Map<string, string>) {
    const problems: string[] = [];
    const patches = plugins.flatMap(p => (p.patches ?? []).map(patch => ({ ...patch, plugin: p.name })));
    const found = new Set<Patch>();
    /** The files that were changed, as Medal would run them */
    const patched = new Map<string, string>();

    for (const [file, original] of files) {
        let code = original;
        for (const patch of patches) {
            const { find } = patch;
            if (find instanceof RegExp) find.lastIndex = 0;
            if (typeof find === "string" ? !code.includes(find) : !find.test(code)) continue;
            found.add(patch);
            const result = applyPatches(code, [patch], { warn() { } });
            for (const { match } of result.failed) problems.push(`**${patch.plugin}**: \`${file}\` no longer has \`${match}\``);
            code = result.code;
        }
        if (code !== original) patched.set(file, code);
    }
    for (const patch of patches) if (!found.has(patch)) problems.push(`**${patch.plugin}**: no file has \`${patch.find}\``);

    return { problems, patched, count: patches.length };
}

/** The snippets each `findExport(module, "snippet", …)` in a source file looks for (and medal.ts's own `memo(…)`) */
export function lookupsIn(source: string): string[][] {
    const lookups: string[][] = [];
    const visit = (node: ts.Node) => {
        if (ts.isCallExpression(node) && /^(?:MedalMod\.)?(?:findExport|memo)$/.test(node.expression.getText(tree))) {
            const snippets = node.arguments.slice(1).filter(ts.isStringLiteralLike).map(a => a.text);
            if (snippets.length) lookups.push(snippets);
        }
        ts.forEachChild(node, visit);
    };
    const tree = ts.createSourceFile("source.tsx", source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    visit(tree);
    return lookups;
}

/**
 * Lists the lookups no file of Medal's can answer. A lookup needs all its snippets in one function; this only checks
 * that they're in one file, so it can miss a problem but doesn't report one that isn't there.
 */
export function checkLookups(lookups: string[][], files: Map<string, string>) {
    const code = [...files.values()];
    return lookups
        .filter(snippets => !code.some(c => snippets.every(s => c.includes(s))))
        .map(snippets => `**findExport**: no file has ${snippets.map(s => `\`${s}\``).join(" with ")}`);
}
