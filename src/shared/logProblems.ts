/** The problems listed in Share logs' file (made by logText.ts, or by medaltv-linux's logs.py), for the page to show */
export function problemsIn(report: string) {
    const section = /^--- PROBLEMS FOUND -*\r?\n([^]*?)(?=\r?\n\r?\n--- |$(?![^]))/m.exec(report)?.[1] ?? "";
    return section.split(/\r?\n/).filter(line => line.trim() && !line.startsWith("None in the last"));
}
