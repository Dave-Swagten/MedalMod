/** A path short enough for a settings row: its last folders, which say the most, after "…" */
export function shortPath(path: string, max = 30) {
    if (path.length <= max) return path;
    const separator = path.includes("\\") ? "\\" : "/";
    const parts = path.split(separator).filter(Boolean);
    let end = parts.pop() ?? path;
    while (parts.length && end.length + parts.at(-1)!.length + 3 <= max) end = parts.pop() + separator + end;
    return `…${separator}${end}`;
}
