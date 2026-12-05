// "What's new" on the Overview page: MedalMod's release notes from GitHub, and on Linux also medaltv-linux's (which
// installs Medal there), one at a time behind a switch.
// The notes are Markdown; this turns the few bits releases use into elements (never into HTML strings).
import { GITHUB_URL } from "../../shared/constants.ts";
import type { ReleaseNotes, ReleaseProject } from "../../shared/ipc.ts";
import { Card, Group, openExternal, UI } from "./ui.tsx";

/** How many releases the list shows */
const SHOWN = 8;

const PROJECTS: Record<ReleaseProject, { name: string; url: string; }> = {
    "medalmod": { name: "MedalMod", url: GITHUB_URL },
    "medaltv-linux": { name: "Medaltv-Linux", url: "https://github.com/Dave-Swagten/Medaltv-Linux" },
};

/** Whether a release is the installed version (v1.2.3 or 1.2.3) */
const isInstalled = (release: ReleaseNotes, installed: string | null) => !!installed && release.version === installed.replace(/^v/, "");

function Link({ href, children }: { href: string; children?: any; }) {
    return (
        <a
            href={href}
            className="text-brand-primary-400 underline-offset-2 hover:underline"
            onClick={(e: any) => { e.preventDefault(); openExternal(href); }}
        >
            {children}
        </a>
    );
}

/** **bold**, `code`, [text](url) and bare links */
function inline(text: string): any[] {
    const out: any[] = [];
    const re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s)]+)/g;
    let last = 0;
    for (let m; (m = re.exec(text));) {
        if (m.index > last) out.push(text.slice(last, m.index));
        const key = out.length;
        if (m[1] != null) out.push(<strong key={key} className="font-semibold text-foreground-0">{inline(m[1])}</strong>);
        else if (m[2] != null) out.push(<code key={key} className="rounded bg-neutral-0/8 px-1 py-0.5 font-mono text-xs">{m[2]}</code>);
        else if (m[3] != null) out.push(<Link key={key} href={m[4]}>{inline(m[3])}</Link>);
        else out.push(<Link key={key} href={m[5]}>{m[5]}</Link>);
        last = re.lastIndex;
    }
    if (last < text.length) out.push(text.slice(last));
    return out;
}

/** Headings, bullet lists and paragraphs */
function Markdown({ text }: { text: string; }) {
    const blocks: any[] = [];
    let list: string[] = [];
    let para: string[] = [];
    const flush = () => {
        if (para.length) blocks.push(<p key={blocks.length}>{inline(para.join(" "))}</p>);
        if (list.length) blocks.push(<ul key={blocks.length} className="flex list-disc flex-col gap-1 pl-5">{list.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>);
        para = [];
        list = [];
    };
    for (const raw of text.replace(/\r/g, "").split("\n")) {
        const line = raw.trim();
        const heading = /^#{1,6}\s+(.*)$/.exec(line);
        const bullet = /^[-*+]\s+(.*)$/.exec(line);
        if (!line) flush();
        else if (heading) {
            flush();
            blocks.push(<span key={blocks.length} className="pt-1 font-semibold text-foreground-0">{inline(heading[1])}</span>);
        } else if (bullet) {
            if (para.length) flush();
            list.push(bullet[1]);
        } else if (list.length && /^\s/.test(raw)) list[list.length - 1] += " " + line;
        else {
            if (list.length) flush();
            para.push(line);
        }
    }
    flush();
    return <div className="flex flex-col gap-2 text-sm leading-relaxed text-foreground-300">{blocks}</div>;
}

/** The notes without GitHub's "Full Changelog" line, and that line's link */
function splitNotes(body: string) {
    let compare: string | undefined;
    const notes = body.replace(/^\s*\*\*Full Changelog\*\*:?\s*(\S+)\s*$/gm, (_, url) => { compare = url; return ""; }).trim();
    return { notes, compare };
}

const dateOf = (r: ReleaseNotes) => new Date(r.date).toLocaleDateString([], { day: "numeric", month: "short", year: "numeric" });

/** A release's notes and links */
function Notes({ release }: { release: ReleaseNotes; }) {
    const { notes, compare } = splitNotes(release.body);
    return (
        <div className="flex flex-col gap-3">
            {notes
                ? <Markdown text={notes} />
                : <span className="text-sm text-foreground-500">Fixes and small changes, no written notes for this one.</span>}
            <span className="flex gap-4 text-xs">
                <Link href={release.url}>Release page</Link>
                {compare && <Link href={compare}>Every change</Link>}
            </span>
        </div>
    );
}

function Title({ release, installed }: { release: ReleaseNotes; installed: string | null; }) {
    return (
        <>
            <span className="font-semibold text-foreground-0">{release.name}</span>
            {isInstalled(release, installed) && <UI.Badge variant="brand">Installed</UI.Badge>}
            <span className="ml-auto text-xs text-foreground-500">{dateOf(release)}</span>
        </>
    );
}

/** A row that opens and closes */
function Fold({ open, onToggle, head, children }: { open: boolean; onToggle(): void; head: any; children?: any; }) {
    return (
        <div className="flex flex-col">
            <button className="flex w-full items-center gap-3 px-4 py-3 text-left" aria-expanded={open} onClick={onToggle}>
                {head}
                <span className="text-foreground-500"><UI.Icon shape={open ? "chevron-up" : "chevron-down"} size={16} /></span>
            </button>
            {open && <div className="px-4 pb-4">{children}</div>}
        </div>
    );
}

/**
 * medaltvLinux: the installed medaltv-linux version (undefined while that's not known yet); with it, a switch shows
 * its releases too, first, since on Linux it's what installs and updates Medal
 */
export function Changelog({ medaltvLinux }: { medaltvLinux?: string | null; }) {
    const { useEffect, useState } = MedalMod.React;
    type Lists = Partial<Record<ReleaseProject, ReleaseNotes[]>>;
    type Failed = Partial<Record<ReleaseProject, boolean>>;
    const [picked, setProject]: [ReleaseProject | null, (p: ReleaseProject) => void] = useState(null);
    const project: ReleaseProject = picked ?? (medaltvLinux ? "medaltv-linux" : "medalmod");
    const [releases, setReleases] = useState({} as Lists);
    const [failed, setFailed] = useState({} as Failed);
    const [history, setHistory] = useState(false);
    const [opened, setOpened] = useState("");

    useEffect(() => {
        if (medaltvLinux === undefined || releases[project]) return;
        setFailed((f: Failed) => ({ ...f, [project]: false }));
        MedalModNative.getReleases(project).then(
            (list: ReleaseNotes[]) => setReleases((r: Lists) => ({ ...r, [project]: list })),
            () => setFailed((f: Failed) => ({ ...f, [project]: true })),
        );
    }, [project, medaltvLinux]);

    const pick = (p: ReleaseProject) => {
        setProject(p);
        setHistory(false);
        setOpened("");
    };
    const installed = project === "medalmod" ? MEDALMOD_VERSION : medaltvLinux ?? null;
    const list: ReleaseNotes[] | undefined = releases[project];
    const [latest, ...older] = list?.slice(0, SHOWN) ?? [];

    return (
        <Group
            id="medalmod-whats-new"
            title="What's new"
            description={<>Release notes from <Link href={`${PROJECTS[project].url}/releases`}>GitHub</Link>.</>}
            action={medaltvLinux && (
                <UI.Tabs variant="pill" value={project} onValueChange={pick}>
                    <UI.TabsList>
                        {(["medaltv-linux", "medalmod"] as ReleaseProject[]).map(p => <UI.TabsTrigger key={p} value={p}>{PROJECTS[p].name}</UI.TabsTrigger>)}
                    </UI.TabsList>
                </UI.Tabs>
            )}
        >
            {failed[project]
                ? <Card className="w-full text-sm text-foreground-300">Couldn't load the release notes. Check your connection and open this page again.</Card>
                : !list
                    ? <Card className="w-full text-sm text-foreground-500">Loading…</Card>
                    : !latest
                        ? <Card className="w-full text-sm text-foreground-500">No releases yet.</Card>
                        : (
                            <Card className="w-full gap-0 divide-y divide-stroke-0/16" style={{ padding: 0 }}>
                                <div className="flex flex-col gap-3 p-4">
                                    <div className="flex items-center gap-3"><Title release={latest} installed={installed} /></div>
                                    <Notes release={latest} />
                                </div>
                                {older.length > 0 && (
                                    <Fold
                                        open={history}
                                        onToggle={() => setHistory(!history)}
                                        head={<span className="flex-1 text-sm font-medium text-foreground-300">Release history ({older.length} older)</span>}
                                    >
                                        <div className="flex flex-col divide-y divide-stroke-0/16 rounded-lg border border-stroke-0/16">
                                            {older.map((r: ReleaseNotes) => (
                                                <Fold key={r.version} open={opened === r.version} onToggle={() => setOpened(opened === r.version ? "" : r.version)} head={<Title release={r} installed={installed} />}>
                                                    <Notes release={r} />
                                                </Fold>
                                            ))}
                                        </div>
                                    </Fold>
                                )}
                            </Card>
                        )}
        </Group>
    );
}
