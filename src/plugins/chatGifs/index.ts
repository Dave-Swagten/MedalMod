import definePlugin from "../../shared/definePlugin.ts";
import { gifOnPage, isTenorPage, linkIn, type GifLink } from "./logic.ts";

// Medal's chat has a GIF picker (GIPHY only), which sends the GIF's address as the message's picture. This does the
// same with a GIF link you type or paste, so everyone in the chat sees the GIF. Links others send are shown as the
// GIF to you only: their message stays as it is.

interface Message {
    text?: string;
    embeds?: { type: string; data?: unknown; [key: string]: unknown; }[];
}

const LOOK_UP_TIME = 3000;
let on = false;
/** Finished once every message so far may be sent, so a GIF being looked up isn't overtaken by the next message */
let queue: Promise<unknown> = Promise.resolve();
/** GIFs of the pages looked up so far; null when a page has none */
const found = new Map<string, Promise<string | null>>();

function gifOf(link: GifLink, native: any): Promise<string | null> {
    if ("src" in link) return Promise.resolve(link.src);
    let gif = found.get(link.page);
    if (!gif) {
        gif = (native.lookUp(link.page) as Promise<string | null>).catch(() => {
            found.delete(link.page); // no internet, say: try again next time
            return null;
        });
        found.set(link.page, gif);
    }
    return gif;
}

/** A picture's size, known as soon as it starts loading; null if it doesn't load */
function sizeOf(src: string): Promise<{ width: number; height: number; } | null> {
    return new Promise(resolve => {
        const image = new Image();
        const end = Date.now() + LOOK_UP_TIME;
        const done = (size: { width: number; height: number; } | null) => {
            clearInterval(timer);
            resolve(size);
        };
        const timer = setInterval(() => {
            if (image.naturalWidth) done({ width: image.naturalWidth, height: image.naturalHeight });
            else if (Date.now() > end) done(null);
        }, 20);
        image.onerror = () => done(null);
        image.src = src;
    });
}

export default definePlugin({
    name: "ChatGifs",
    description: "GIF links from GIPHY and Tenor become the GIF in Medal's chat",
    patches: [
        {
            find: "medal-chat-body-",
            replacement: [
                {
                    // sending a message, before the reply and an uploaded picture are added to it
                    match: /(async\(\{text:(\i),embeds:(\i)=\[\]\}\)=>\{)(?=const \i=\i\?\i\(\{realtime:\i,communityId:\i,messageId:\i\}\):null,\i=(\i)\?\{type:"image",mediaId:\4,)/,
                    replace: "$1({text:$2,embeds:$3}=await $self.outgoing({text:$2,embeds:$3},!!$4));",
                },
                {
                    // showing a message
                    match: /(\{messageId:\i,text:(\i),from:\i,editedAt:\i,createdAt:\i,updatedAt:\i,currentUser:[^{}]{0,200}?,imageUrl:)(\i)(?=,onCopyImage:\i,isImageUrlHighRisk:)/,
                    replace: "$1$self.useGif($2,$3)",
                },
            ],
        },
    ],

    native: {
        /** The GIF on a Tenor page. Runs here as Medal's window may not read other sites. */
        async lookUp(page: string): Promise<string | null> {
            const signal = AbortSignal.timeout(LOOK_UP_TIME);
            // follows redirects itself, so it never leaves Tenor
            for (let i = 0; i < 4 && isTenorPage(page); i++) {
                const res = await fetch(page, { signal, redirect: "manual", headers: { accept: "text/html" } });
                const next = res.headers.get("location");
                if (res.ok) return gifOnPage(await res.text());
                if (!next || !URL.canParse(next, page)) return null;
                page = new URL(next, page).href;
            }
            return null;
        },
    },

    start() {
        on = true;
    },
    stop() {
        on = false;
        found.clear();
    },

    /** A message about to be sent; one with a GIF link gets the GIF instead, if it loads */
    outgoing(message: Message, hasImage: boolean): Promise<Message> {
        const turn = queue.then(() => this.withGif(message, hasImage));
        queue = turn;
        return turn;
    },

    async withGif(message: Message, hasImage: boolean): Promise<Message> {
        const { text, embeds = [] } = message;
        const link = on && !hasImage && !embeds.some(e => e.type === "image") ? linkIn(text) : null;
        if (!link) return message;
        try {
            const src = await gifOf(link, this.native);
            const size = src && await sizeOf(src);
            if (!size) return message;
            const kept = embeds.filter(e => e.type !== "url" || !linkIn(e.data as string));
            return { text: link.rest, embeds: [...kept, { type: "image", data: src, ...size }] };
        } catch (e) {
            console.warn("[MedalMod] ChatGifs: sending the link as it is", e);
            return message;
        }
    },

    /** The picture to show with a message (a React hook): its own, or else the GIF its text links to */
    useGif(text: string, picture: string): string {
        const { useState, useEffect } = MedalMod.React;
        const [looked, setLooked] = useState(null) as [{ page: string; src: string | null; } | null, (v: { page: string; src: string | null; }) => void];
        const link = on && !picture ? linkIn(text) : null;
        const page = link && "page" in link ? link.page : null;
        useEffect(() => {
            if (!page) return;
            let gone = false;
            void gifOf({ page }, this.native).then(src => { if (!gone) setLooked({ page, src }); });
            return () => { gone = true; };
        }, [page]);
        if (!link) return picture;
        return "src" in link ? link.src : looked?.page === page && looked?.src || picture;
    },
});
