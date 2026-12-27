// Which links are GIFs, and where the GIF itself is. Only from the sites Medal's window may show pictures from
// (img-src in its Content-Security-Policy), so that people without MedalMod see the GIF too.

/** A GIF's own address, or the page that has to be looked up for it */
export type GifLink = { src: string; } | { page: string; };

const TENOR = /^(?:www\.)?tenor\.com$/;

function parse(link: unknown): URL | null {
    if (typeof link !== "string" || !/^https:\/\//i.test(link) || !URL.canParse(link)) return null;
    const url = new URL(link);
    return url.port || url.username || url.password ? null : url;
}

/** A page of one GIF on Tenor: /view/<name>-gif-<number>, with or without a language, or the short /<code>.gif */
export function isTenorPage(link: unknown): boolean {
    const url = parse(link);
    return !!url && TENOR.test(url.host) && /^\/(?:(?:[a-z]{2}(?:-[a-z]+)?\/)?view\/[^/]+\/?|\w+\.gif)$/i.test(url.pathname);
}

export function readLink(link: unknown): GifLink | null {
    const url = parse(link);
    if (!url) return null;
    const { host, pathname } = url;

    // GIPHY: every link has the GIF's id in it. 200.gif is the size Medal's own GIF picker sends.
    const giphy = /^(?:www\.)?giphy\.com$/.test(host) ? /^\/(?:gifs|stickers|clips|embed|media)\/(?:[^/]*-)?([A-Za-z0-9]{8,})\/?$/
        : /^(?:media\d*|i)\.giphy\.com$/.test(host) ? /^\/(?:media\/(?:v1\.[^/]+\/)?)?([A-Za-z0-9]{8,})(?:\/[^/]+)?\.(?:gif|webp|mp4)$/
        : null;
    if (giphy) {
        const id = pathname.match(giphy)?.[1];
        return id ? { src: `https://media.giphy.com/media/${id}/200.gif` } : null;
    }

    // Tenor has the same pictures on other hosts, but Medal only shows them from this one
    if (/^(?:media\d*|c)\.tenor\.com$/.test(host)) {
        const path = pathname.match(/^\/(?:m\/)?([\w-]+\/[^/]+\.(?:gif|webp))$/)?.[1];
        return path ? { src: `https://media.tenor.com/${path}` } : null;
    }
    if (isTenorPage(link)) return { page: link as string };

    // KLIPY's pages can't be looked up: they check for bots
    if (host === "static.klipy.com" && /\.(?:gif|webp)$/.test(pathname)) return { src: url.origin + pathname };
    return null;
}

/** The first GIF link in a message, and the message without it */
export function linkIn(text: string | null | undefined): GifLink & { rest: string; } | null {
    if (!text || text.startsWith("/")) return null; // "/": one of Medal's commands
    for (const { 0: word, index } of text.matchAll(/\S+/g)) {
        const link = readLink(word);
        if (link) return { ...link, rest: `${text.slice(0, index).trimEnd()} ${text.slice(index + word.length).trimStart()}`.trim() };
    }
    return null;
}

/** The GIF on a Tenor page */
export function gifOnPage(html: string): string | null {
    const link = readLink(html.match(/<meta[^>]*\bproperty="og:image"[^>]*\bcontent="([^"]+)"/)?.[1]);
    return link && "src" in link ? link.src : null;
}
