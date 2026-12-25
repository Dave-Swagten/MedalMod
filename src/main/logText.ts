// The text of Share logs' file: which log lines help, and taking personal data out of them. medaltv-linux's logs.py
// does the same in Python for Linux, so a change here probably belongs there too.
import { isIP } from "net";

export const WIDTH = 78;

// --- personal data ---

/** User and computer names that say nothing about anyone, and would blank out half the file */
const COMMON = new Set(["user", "root", "admin", "administrator", "home", "linux", "windows", "medal", "medaltv", "medalmod", "game", "games", "gamer",
    "steam", "deck", "steamdeck", "desktop", "laptop", "computer", "localhost", "pc", "arch", "archlinux", "cachyos", "fedora", "ubuntu", "debian", "mint"]);
/** Keys whose value is an account's or a secret, in JSON ("userId":1), code (userId: 1) and settings (user_id=1) */
const PRIVATE_KEYS = String.raw`[\w-]*(?:token|password|passwd|secret|cookie|authorization|api[_-]?key|session[_-]?id|user[_-]?id|user[_-]?name|display[_-]?name|nick[_-]?name|real[_-]?name|e-?mail|ip[_-]?address)`;
const PRIVATE_VALUE = new RegExp(String.raw`(\\*["']?)\b(${PRIVATE_KEYS})\1(\s*[:=]\s*)(\\+".*?\\+"|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|(?:Bearer|Basic)\s+\S+|[^\s,;&}\]"']+)`, "gi");

function privateValue(all: string, quote: string, key: string, sep: string, value: string) {
    if (/^(null|undefined|none|true|false|)$/i.test(value.replace(/^[\\"']+|[\\"']+$/g, ""))) return all;
    const end = /^\\*["']/.exec(value)?.[0] ?? quote; // a number in JSON gets quotes, so it stays JSON
    return `${quote}${key}${quote}${sep}${end}<removed>${end}`;
}
const address = (text: string) => !isIP(text) || /^(127\.|0\.0\.0\.0$|::1?$)/.test(text) ? text : "<ip>";

type Rule = [find: RegExp, put: string | ((...m: string[]) => string)];
const RULES: Rule[] = [
    [/\x1b\[[0-9;?]*[ -/]*[@-~]/g, ""],
    [/(\/api\/webhooks\/)[^\s"']+/g, "$1<removed>"],
    // what follows ? or # in a link, and a login in it
    [/(\b[a-z][a-z0-9+.-]*:\/\/[^\s"'<>?#]+)[?#][^\s"'<>)]*/gi, "$1?<removed>"],
    [/(:\/\/)[^/\s@]+@/g, "$1<removed>@"],
    [/\beyJ[\w-]+\.[\w-]+(?:\.[\w-]*)?/g, "<removed>"],
    [PRIVATE_VALUE, privateValue],
    [/\b(Bearer|Basic) [\w.~+/=-]{8,}/g, "$1 <removed>"],
    [/[\w.+%-]+@[\w-]+(?:\.[\w-]+)+/g, "<email>"],
    [/(medal\.tv\/(?:u|users?)\/)[^/\s"'?]+/gi, "$1<id>"],
    [/(\/users?\/)\d+/g, "$1<id>"],
    // Bluetooth and network devices' addresses
    [/(?<![0-9A-Fa-f])[0-9A-Fa-f]{2}(?:([:_-])[0-9A-Fa-f]{2})(?:\1[0-9A-Fa-f]{2}){4}(?![0-9A-Fa-f])/g, "<device>"],
    [/(?<![\w.])\d{1,3}(?:\.\d{1,3}){3}(?![\w.]*\d)/g, address],
    [/(?<![\w:])[0-9A-Fa-f:]*:[0-9A-Fa-f]*:[0-9A-Fa-f:.]*[0-9A-Fa-f](?![\w:])/g, address],
    // long ids and keys (with a digit in them, unlike long names), and Discord's ids
    [/(?<![\w-])(?=[\w-]*\d)(?=[\w-]*[A-Za-z])[\w-]{32,}(?![\w-])/g, "<id>"],
    [/(?<!\d)\d{17,20}(?!\d)/g, "<id>"],
];

const escape = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/-]/g, "\\$&");

/** Takes personal data out of a text */
export function redactor({ home, user, host }: { home: string; user: string; host: string; }) {
    const paths: Rule[] = [
        // Windows' paths also show up with / (links) and \\ (JSON)
        ...home.length > 1 ? [[new RegExp(home.split(/[\\/]/).map(escape).join(String.raw`(?:\\+|/)`) + String.raw`(?![\w.-])`, "gi"), "~"] as Rule] : [],
        [/(\/(?:home|run\/media|media|Users)\/)(?!<)[^/\s"':]+/g, "$1<user>"],
        [/([A-Za-z]:\\+Users\\+)(?!<)[^\\\s"':]+/gi, "$1<user>"],
    ];
    // the longest first: a computer is often named after its user
    const words = [[user, "<user>"], [host, "<computer>"]]
        .filter(([word]) => word.length > 2 && !COMMON.has(word.toLowerCase()))
        .sort((a, b) => b[0].length - a[0].length)
        .map(([word, put]): Rule => [new RegExp(String.raw`(?<!\w)${escape(word)}(?!\w)`, "gi"), put]);
    const rules = [...paths, ...RULES, ...words];
    return (text: string) => rules.reduce((t, [find, put]) => t.replace(find, put as string), text);
}

// --- lines ---

const NOISE = /\[MedalMod\] NoTelemetry blocked/;
const PROBLEM = /\b(?:errors?|fail(?:ed|s|ure)?|(?:could|did|can|is|are|was|does)(?:n't| not)|can't|cannot|unable|warning|denied|crash(?:ed)?|fatal|uncaught|threw|had no effect|skipping)\b/i;
const TIME = /^\d\d:\d\d:\d\d /;
const TIMES = /  \((\d+) times\)$/;
const RUN_START = 150, RUN_END = 250, LINE = 600;

export const times = (line: string, n: number) => n > 1 ? `${line}  (${n} times)` : line;

/** A saved run's lines, redacted, with repeats counted */
export function usefulLines(text: string, redact: (text: string) => string) {
    const counted: [line: string, n: number][] = [];
    for (const raw of text.split(/\r?\n/)) {
        if (!raw.trim() || NOISE.test(raw)) continue;
        let line = redact(raw.trimEnd());
        if (line.length > LINE) line = `${line.slice(0, LINE)} ...`;
        const last = counted.at(-1);
        if (last && last[0].replace(TIME, "") === line.replace(TIME, "")) last[1]++;
        else counted.push([line, 1]);
    }
    return counted.map(([line, n]) => times(line, n));
}

export const shorten = (lines: string[]) => lines.length <= RUN_START + RUN_END ? lines
    : [...lines.slice(0, RUN_START), `... ${lines.length - RUN_START - RUN_END} lines left out ...`, ...lines.slice(-RUN_END)];

/** The lines of these runs (this one first) that say something went wrong: this run's first, then the most frequent */
export function problems(runs: string[][]) {
    const count = new Map<string, number>(), now = new Set<string>();
    for (const [i, full] of runs.flatMap((run, i) => run.map(line => [i, line] as const))) {
        const n = Number(TIMES.exec(full)?.[1] ?? 1), line = full.replace(TIMES, "").replace(TIME, "");
        if (/^\s/.test(line) || !PROBLEM.test(line)) continue;
        count.set(line, (count.get(line) ?? 0) + n);
        if (i === 0) now.add(line);
    }
    // (one from the run before may be solved already)
    return [...count].sort((a, b) => Number(now.has(b[0])) - Number(now.has(a[0])) || b[1] - a[1]).slice(0, 15)
        .map(([line, n]) => times(line, n) + (now.has(line) ? "" : "  [last run only]"));
}

/** One error in Medal's log files, "[12-25 13:06:52.200] [Main] [ERROR] ...", up to the next one or the next time Medal started */
const MEDAL_ENTRY = /^\[(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)[\d.]*\] (?:\[\w+\] )?(?:\[ERROR\] )?(.*(?:\r?\n(?!\[\d\d-\d\d |NEW LOGS STARTING).*)*)/gm;

/** The errors Medal logged itself in the last days */
export function medalErrors(files: string[], redact: (text: string) => string, now = Date.now(), days = 3, most = 30) {
    const found = new Map<string, { at: number; n: number; }>();
    for (const [, month, day, h, m, s, text] of files.flatMap(f => [...f.matchAll(MEDAL_ENTRY)])) {
        // no year in it: the last time it was that day
        const time = (year: number) => new Date(year, +month - 1, +day, +h, +m, +s).getTime();
        const year = new Date(now).getFullYear();
        const at = time(year) <= now + 86400000 ? time(year) : time(year - 1);
        if (at < now - days * 86400000) continue;
        const message = redact(text).trim().split("\n").slice(0, 3).map(l => l.trim()).join(" | ").slice(0, 300);
        if (!message) continue;
        const seen = found.get(message);
        found.set(message, { at: Math.max(at, seen?.at ?? 0), n: (seen?.n ?? 0) + 1 });
    }
    return [...found].sort((a, b) => a[1].at - b[1].at).slice(-most).map(([message, { at, n }]) => `${date(at)}  ${times(message, n)}`);
}

const two = (n: number) => String(n).padStart(2, "0");
/** "25 Dec 14:02" */
export function date(at: number | Date) {
    const d = new Date(at);
    return `${two(d.getDate())} ${d.toLocaleString("en", { month: "short" })} ${two(d.getHours())}:${two(d.getMinutes())}`;
}
/** "20261225-1402", for file names */
export function stamp(d = new Date()) {
    return `${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`;
}

export interface Report {
    system: [name: string, value: string][];
    medalMod: string[];
    /** Saved runs' text, this run first */
    runs: string[];
    errors: string[];
}

export function reportText({ system, medalMod, runs, errors }: Report, redact: (text: string) => string, now = new Date()) {
    const lines = runs.map(r => usefulLines(r, redact));
    const section = (title: string, body: string[]) => ["", `--- ${title} `.padEnd(WIDTH, "-"), ...body];
    return [
        "MEDALMOD LOGS".padEnd(WIDTH - 17) + `${date(now).slice(0, 6)} ${now.getFullYear()} ${date(now).slice(7)}`,
        "=".repeat(WIDTH),
        "Names, accounts and addresses were taken out. Look it through before you",
        "share it, in case something slipped by.",
        "",
        ...system.map(([name, value]) => `${name.padEnd(14)} ${redact(value)}`),
        ...section("PROBLEMS FOUND", lines.length && problems(lines).length ? problems(lines) : ["None in the last two runs."]),
        ...section("MEDALMOD", medalMod.map(redact)),
        ...section("THIS RUN", lines[0]?.length ? shorten(lines[0]) : ["Nothing saved."]),
        ...lines[1] ? section("LAST RUN", shorten(lines[1])) : [],
        ...section("ERRORS MEDAL LOGGED, LAST 3 DAYS", errors.length ? errors : ["None."]),
    ].join("\n") + "\n";
}
