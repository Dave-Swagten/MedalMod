import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";

import plugin from "../src/plugins/chatGifs/index.ts";
import { gifOnPage, isTenorPage, linkIn, readLink } from "../src/plugins/chatGifs/logic.ts";
import { applyPatches } from "../src/shared/patches.ts";

const GIPHY = "https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/200.gif";
const TENOR = "https://media.tenor.com/T5PNtBEfuxQAAAAC/black-power.gif";
const TENOR_PAGE = "https://tenor.com/view/black-power-gif-5734152923837872916";
const KLIPY = "https://static.klipy.com/ii/35ccce3d852f7995dd2da910f2abd795/2c/59/NiBtvUhr.webp";

test("every kind of GIPHY link becomes its GIF", () => {
    for (const link of [
        "https://giphy.com/gifs/3o7TKSjRrfIPjeiVyM",
        "https://giphy.com/gifs/newyorkcomiccon-mind-blown-nycc-3o7TKSjRrfIPjeiVyM",
        "https://www.giphy.com/stickers/mind-blown-3o7TKSjRrfIPjeiVyM?utm_source=x",
        "https://giphy.com/embed/3o7TKSjRrfIPjeiVyM",
        "https://media.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.gif",
        "https://media2.giphy.com/media/v1.Y2lkPTc5MGI3NjExb/3o7TKSjRrfIPjeiVyM/giphy.mp4",
        "https://i.giphy.com/3o7TKSjRrfIPjeiVyM.gif",
        "https://i.giphy.com/media/3o7TKSjRrfIPjeiVyM/giphy.webp",
    ]) assert.deepEqual(readLink(link), { src: GIPHY }, link);
});

test("Tenor's image links go to the address Medal can show, and its pages are looked up", () => {
    for (const link of [TENOR, "https://media1.tenor.com/m/T5PNtBEfuxQAAAAC/black-power.gif", "https://c.tenor.com/T5PNtBEfuxQAAAAC/black-power.gif"])
        assert.deepEqual(readLink(link), { src: TENOR }, link);
    for (const link of [TENOR_PAGE, "https://tenor.com/es/view/black-power-gif-5734152923837872916", "https://www.tenor.com/view/x-gif-1", "https://tenor.com/gZKDZZPnjKW.gif"])
        assert.deepEqual(readLink(link), { page: link }, link);
});

test("KLIPY's image links work, not its videos", () => {
    assert.deepEqual(readLink(KLIPY), { src: KLIPY });
    assert.equal(readLink("https://static.klipy.com/ii/a/b/c/x.mp4"), null);
    assert.equal(readLink("https://klipy.com/gifs/baby-goat-20"), null);
});

test("other links stay links", () => {
    for (const link of [
        "https://medal.tv/clips/1", "https://example.com/a.gif", "http://giphy.com/gifs/3o7TKSjRrfIPjeiVyM", "https://giphy.com/", "https://giphy.com/search/wow",
        "https://giphy.com/newyorkcomiccon", "https://tenor.com/", "https://tenor.com/search/wow-gifs", "https://media.tenor.com/T5PNtBEfuxQAAAPo/black-power.mp4",
        "https://giphy.com.evil.example/gifs/3o7TKSjRrfIPjeiVyM", "https://evil.example/giphy.com/gifs/3o7TKSjRrfIPjeiVyM", "https://user@tenor.com/view/x-gif-1",
        "https://tenor.com:8443/view/x-gif-1", "giphy", "",
    ]) assert.equal(readLink(link), null, link);
});

test("finds the link in a message, and the text around it", () => {
    assert.deepEqual(linkIn(TENOR), { src: TENOR, rest: "" });
    assert.deepEqual(linkIn(`lol  ${TENOR_PAGE} look`), { page: TENOR_PAGE, rest: "lol look" });
    assert.deepEqual(linkIn(`https://medal.tv/clips/1 ${TENOR}`), { src: TENOR, rest: "https://medal.tv/clips/1" });
    assert.deepEqual(linkIn(`one\ntwo ${TENOR}`), { src: TENOR, rest: "one\ntwo" });
    for (const text of ["hi", "", undefined, `/red ${TENOR}`]) assert.equal(linkIn(text), null);
});

test("reads the GIF off a Tenor page, only from Tenor", () => {
    const page = (src: string) => `<html><meta class="dynamic" property="og:image" content="${src}"><meta property="og:image:width" content="450">`;
    assert.equal(gifOnPage(page("https://media1.tenor.com/m/T5PNtBEfuxQAAAAC/black-power.gif")), TENOR);
    assert.equal(gifOnPage(page("https://example.com/a.gif")), null);
    assert.equal(gifOnPage(page(TENOR_PAGE)), null);
    assert.equal(gifOnPage("<html>"), null);
});

test("only Tenor's pages may be looked up", () => {
    assert.ok(isTenorPage(TENOR_PAGE));
    for (const url of [TENOR, "https://giphy.com/gifs/3o7TKSjRrfIPjeiVyM", "http://tenor.com/view/x-gif-1", "https://127.0.0.1/view/x-gif-1", "file:///etc/passwd", 5]) assert.equal(isTenorPage(url), false, String(url));
});

// ---------------------------------------------------------------------------------------------
// The plugin, in a pretend window

const real = { fetch: globalThis.fetch, Image: (globalThis as any).Image, MedalMod: (globalThis as any).MedalMod };
const native = plugin.native!;
let lookups: string[], broken: boolean;

beforeEach(() => {
    lookups = [];
    broken = false;
    (globalThis as any).Image = class {
        naturalWidth = 0; naturalHeight = 0; onerror?: () => void;
        set src(_: string) { setTimeout(() => broken ? this.onerror?.() : Object.assign(this, { naturalWidth: 450, naturalHeight: 254 })); }
    };
    plugin.native = { lookUp: async (url: string) => { lookups.push(url); return url === TENOR_PAGE ? TENOR : null; } };
    plugin.start!();
});
afterEach(() => {
    plugin.stop!();
    plugin.native = native;
    Object.assign(globalThis, real);
});

const image = { type: "image", data: TENOR, width: 450, height: 254 };

test("a GIF link is sent as the GIF, as Medal's own picker does", async () => {
    assert.deepEqual(await plugin.outgoing({ text: TENOR, embeds: [{ type: "url", data: TENOR }] }, false), { text: "", embeds: [image] });
    assert.deepEqual(await plugin.outgoing({ text: `lol ${TENOR_PAGE}`, embeds: [] }, false), { text: "lol", embeds: [image] });
});

test("replies, tags and other links stay in the message", async () => {
    const others = [{ type: "tag", data: { userId: "1" } }, { type: "url", data: "https://medal.tv/clips/1" }];
    const sent = await plugin.outgoing({ text: `@a https://medal.tv/clips/1 ${TENOR}`, embeds: [...others, { type: "url", data: TENOR }] }, false);
    assert.deepEqual(sent, { text: "@a https://medal.tv/clips/1", embeds: [...others, image] });
});

test("what isn't a GIF link is sent as it is", async () => {
    const same = async (message: any, hasImage = false) => assert.equal(await plugin.outgoing(message, hasImage), message);
    await same({ text: "hi", embeds: [] });
    await same({ text: TENOR, embeds: [] }, true); // an uploaded picture goes with it
    await same({ text: TENOR, embeds: [{ type: "image", data: GIPHY }] });
    await same({ text: "https://tenor.com/view/gone-gif-1", embeds: [] });
    broken = true;
    await same({ text: TENOR, embeds: [] });
    broken = false;
    plugin.stop!();
    await same({ text: TENOR, embeds: [] });
});

test("a message sent right after a GIF doesn't overtake it", async () => {
    const order: string[] = [];
    await Promise.all([TENOR_PAGE, "haha"].map(async text => { await plugin.outgoing({ text, embeds: [] }, false); order.push(text); }));
    assert.deepEqual(order, [TENOR_PAGE, "haha"]);
});

/** React's hooks, for one component; `render` runs it again and then its effects */
function component<T>(body: () => T) {
    const cells: any[] = [];
    let at = 0, effects: (() => void)[] = [];
    (globalThis as any).MedalMod = { React: {
        useState: (first: any) => { const i = at++; cells[i] ??= { value: first }; return [cells[i].value, (v: any) => { cells[i].value = v; }]; },
        useEffect: (effect: () => void, deps: any[]) => {
            const i = at++;
            if (cells[i]?.every((d: any, n: number) => d === deps[n])) return;
            cells[i] = deps;
            effects.push(effect);
        },
    } };
    return () => { at = 0; const out = body(); for (const e of effects.splice(0)) e(); return out; };
}

test("a GIF link someone else sent shows as the GIF", async () => {
    assert.equal(component(() => plugin.useGif(`look ${TENOR}`, ""))(), TENOR);
    assert.equal(component(() => plugin.useGif(TENOR, "https://medal.tv/own.png"))(), "https://medal.tv/own.png");
    assert.equal(component(() => plugin.useGif("hi", ""))(), "");

    const render = component(() => plugin.useGif(TENOR_PAGE, ""));
    assert.equal(render(), "");
    await new Promise(r => setTimeout(r, 5));
    assert.equal(render(), TENOR);
    render();
    component(() => plugin.useGif(TENOR_PAGE, ""))();
    assert.deepEqual(lookups, [TENOR_PAGE], "each page is looked up once");
    plugin.stop!();
    assert.equal(component(() => plugin.useGif(TENOR, ""))(), "");
});

test("looking up a page only ever asks Tenor", async () => {
    const asked: string[] = [];
    const answers: Record<string, () => Response> = {
        "https://tenor.com/gZKDZZPnjKW.gif": () => new Response(null, { status: 301, headers: { location: TENOR_PAGE } }),
        [TENOR_PAGE]: () => new Response(`<meta property="og:image" content="${TENOR}">`),
        "https://tenor.com/away.gif": () => new Response(null, { status: 302, headers: { location: "http://192.168.1.1/" } }),
        "https://tenor.com/loop.gif": () => new Response(null, { status: 302, headers: { location: "/loop.gif" } }),
        "https://tenor.com/view/gone-gif-1": () => new Response("", { status: 404 }),
    };
    globalThis.fetch = (async (url: any, o: any) => { asked.push(String(url)); assert.equal(o.redirect, "manual"); return answers[String(url)](); }) as any;
    assert.equal(await native.lookUp!("https://tenor.com/gZKDZZPnjKW.gif"), TENOR);
    assert.equal(await native.lookUp!("https://tenor.com/away.gif"), null);
    assert.equal(await native.lookUp!("https://tenor.com/loop.gif"), null);
    assert.equal(await native.lookUp!("https://tenor.com/view/gone-gif-1"), null);
    assert.equal(await native.lookUp!("http://192.168.1.1/"), null);
    assert.ok(asked.every(u => new URL(u).host === "tenor.com"), asked.join());
    assert.ok(asked.length < 12);
});

test("the patches fit Medal's chat", () => {
    // pieces of Medal 2652's renderer-MedalChat.js
    const code = 'b="medal-chat-body-";F=(0,p.useCallback)(async({text:me,embeds:Ne=[]})=>{const Ve=ae?fo({realtime:e,communityId:r,messageId:ae}):null,nt=ge?{type:"image",mediaId:ge,x:1}:null;send(me,Ne)},[r]);'
        + "return(0,t.jsx)(fn,{messageId:r,text:h,from:y,editedAt:S,createdAt:w,updatedAt:N,currentUser:o,inThread:T,imageUrl:z,onCopyImage:c,isImageUrlHighRisk:W})";
    const { code: patched, failed } = applyPatches(code, plugin.patches!.map(p => ({ ...p, plugin: "ChatGifs" })));
    assert.deepEqual(failed, []);
    assert.ok(patched.includes('=>{({text:me,embeds:Ne}=await MedalMod.plugins["ChatGifs"].outgoing({text:me,embeds:Ne},!!ge));const Ve='), patched);
    assert.ok(patched.includes('imageUrl:MedalMod.plugins["ChatGifs"].useGif(h,z),onCopyImage'), patched);
});
