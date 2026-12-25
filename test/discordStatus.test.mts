// The Discord bot's status (discord-status/worker.ts), with a stand-in for Discord's gateway and Cloudflare's storage.
import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import worker, { StatusBot } from "../discord-status/worker.ts";

const START = 1_800_000_000_000;
let sockets: Gateway[], stats: any, discord: { method: string, path: string, body: any }[], messages: any[], refuse: string, stored: Map<string, unknown>, alarm: number | null;

class Gateway {
    sent: any[] = [];
    closed: number | null = null;
    listeners: Record<string, (event: any) => void> = {};
    url: string;
    constructor(url: string) { this.url = url; sockets.push(this); }
    addEventListener(type: string, listener: (event: any) => void) { this.listeners[type] = listener; }
    send(data: string) { this.sent.push(JSON.parse(data)); }
    close(code: number) { this.closed = code; }
    /** Discord sends something */
    async get(message: object) { await this.listeners.message({ data: JSON.stringify(message) }); }
    /** Discord closes the connection */
    async end(code: number) { await this.listeners.close({ code, reason: "" }); }
    ops() { return this.sent.map(m => m.op); }
}

const storage = {
    get: async (key: string) => stored.get(key),
    put: async (key: string, value: unknown) => void stored.set(key, value),
    getAlarm: async () => alarm,
    setAlarm: async (at: number) => { alarm = at; },
};
const newBot = (token: string | undefined = "token") => new StatusBot({ storage }, { DISCORD_TOKEN: token, STATS_CHANNEL: "9" });
const clock = (t: any) => t.mock.timers.enable({ apis: ["Date"], now: START });
/** Runs the alarm when it's due */
async function due(t: any, bot: StatusBot) {
    t.mock.timers.setTime(Math.max(alarm!, Date.now()));
    alarm = null;
    await bot.alarm();
}
async function connected() {
    const bot = newBot();
    await bot.alarm();
    await sockets[0].get({ op: 10, d: { heartbeat_interval: 41250 } });
    await sockets[0].get({ op: 0, s: 1, t: "READY", d: { user: { id: "7" } } });
    return bot;
}

beforeEach(() => {
    sockets = [];
    stored = new Map();
    alarm = null;
    stats = { updated: "2026-12-25T05:53:00Z",
        medalmod: { installs: "~220", downloads: "1.6k", version: "v0.13.0" }, linux: { installs: "~120", downloads: "1.3k", version: "v0.11.3" } };
    discord = [];
    messages = [{ id: "1", author: { id: "7" }, flags: 0 }, { id: "2", author: { id: "5" }, flags: 1 << 15 }];
    refuse = "";
    globalThis.WebSocket = Gateway as any;
    globalThis.fetch = (async (url: string, { method = "GET", body, headers }: any = {}) => {
        if (url.endsWith("/stats.json")) return stats ? Response.json(stats) : new Response("not found", { status: 404 });
        if (url.endsWith("/banner.png")) return new Response(new Uint8Array([1, 2, 3]));
        const path = url.replace("https://discord.com/api/v10", "");
        assert.notEqual(path, url, "only Discord otherwise");
        assert.equal(headers.Authorization, "Bot token");
        discord.push({ method, path, body: body && JSON.parse(body) });
        if (path.startsWith(refuse || "-")) return new Response("{}", { status: 500 });
        if (method === "GET") return Response.json(messages);
        if (method === "POST") { messages.unshift({ id: "3", author: { id: "7" }, flags: 1 << 15 }); return Response.json(messages[0]); }
        const id = path.match(/messages\/(\d+)/)?.[1];
        return id && !messages.some(m => m.id === id) ? new Response("{}", { status: 404 }) : Response.json({});
    }) as any;
    console.log = console.warn = () => {};
});

test("logs in with both projects' installs as its status", async t => {
    clock(t);
    await connected();
    assert.match(sockets[0].url, /^wss:\/\/gateway\.discord\.gg\//);
    const [identify] = sockets[0].sent;
    assert.equal(identify.op, 2);
    assert.equal(identify.d.token, "token");
    assert.equal(identify.d.intents, 0, "reads nothing in the server");
    assert.deepEqual(identify.d.presence.activities, [{ type: 4, name: "Custom Status", state: "🏅 220 · 🐧 120 installs" }]);
});

test("sends heartbeats in time", async t => {
    clock(t);
    const bot = await connected();
    assert.ok(alarm! <= START + 41250);
    await due(t, bot);
    assert.deepEqual(sockets[0].sent.at(-1), { op: 1, d: 1 });
    const beat = Date.now();
    await sockets[0].get({ op: 11 });
    assert.ok(alarm! > beat && alarm! <= beat + 41250);
    await due(t, bot);
    assert.deepEqual(sockets[0].ops(), [2, 1, 1]);
    await sockets[0].get({ op: 1 });
    assert.deepEqual(sockets[0].ops(), [2, 1, 1, 1], "Discord can ask for one");
});

test("connects again when Discord stops answering", async t => {
    clock(t);
    const bot = await connected();
    for (let i = 0; i < 4; i++) { await due(t, bot); await sockets[0].get({ op: 11 }); }
    await due(t, bot);
    await due(t, bot);
    assert.equal(sockets[0].closed, 4000);
    assert.equal(sockets.length, 2);
});

test("connects again when Discord asks to or closes the connection", async t => {
    clock(t);
    const bot = await connected();
    t.mock.timers.setTime(START + 3_600_000);
    await sockets[0].get({ op: 7 });
    await due(t, bot);
    assert.equal(sockets.length, 2);
    t.mock.timers.setTime(START + 7_200_000);
    await sockets[1].end(1006);
    await due(t, bot);
    assert.equal(sockets.length, 3);
});

test("never logs in near 1000 times a day, when Discord would reset the token", async t => {
    clock(t);
    let bot = newBot();
    await bot.alarm();
    while (Date.now() < START + 86_400_000) {
        const socket = sockets.at(-1)!;
        if (socket.closed === null) { await socket.get({ op: 10, d: { heartbeat_interval: 41250 } }); socket.closed = 0; await socket.end(1006); }
        if (sockets.length % 5 === 0) bot = newBot(); // Cloudflare restarted it: only its storage is left
        await due(t, bot);
    }
    assert.ok(sockets.length > 100 && sockets.length < 900, `${sockets.length} logins`);
});

test("a wrong token is tried only now and then", async t => {
    clock(t);
    const bot = newBot();
    await bot.alarm();
    await sockets[0].get({ op: 10, d: { heartbeat_interval: 41250 } });
    await sockets[0].end(4004);
    while (alarm! < START + 600_000) await due(t, bot);
    assert.equal(sockets.length, 1);
    await due(t, bot);
    assert.equal(sockets.length, 2);
});

test("waits for its token", async t => {
    clock(t);
    const bot = new StatusBot({ storage }, { STATS_CHANNEL: "9" });
    await bot.alarm();
    assert.equal(sockets.length, 0);
    assert.ok(alarm);
});

test("new numbers show within an hour or so, without logging in again", async t => {
    clock(t);
    const bot = await connected();
    stats.medalmod.installs = "~230";
    while (Date.now() < START + 3_700_000) { await due(t, bot); await sockets[0].get({ op: 11 }); }
    const updates = sockets[0].sent.filter(m => m.op === 3);
    assert.equal(updates.length, 1);
    assert.equal(updates[0].d.activities[0].state, "🏅 230 · 🐧 120 installs");
    assert.equal(sockets.length, 1);
});

test("keeps the last numbers when they can't be read, and shows none it doesn't know", async t => {
    clock(t);
    const bot = await connected();
    const before = stats;
    stats = null;
    while (Date.now() < START + 3_700_000) { await due(t, bot); await sockets[0].get({ op: 11 }); }
    assert.ok(!sockets[0].ops().includes(3));
    stats = { ...before, linux: { ...before.linux, installs: "~130" } };
    const failed = Date.now();
    while (Date.now() < failed + 6 * 60_000) { await due(t, bot); await sockets[0].get({ op: 11 }); }
    assert.equal(sockets[0].sent.find(m => m.op === 3).d.activities[0].state, "🏅 220 · 🐧 130 installs", "tries again soon");
    stats = null;
    stored.clear();
    await newBot().alarm();
    await sockets[1].get({ op: 10, d: { heartbeat_interval: 41250 } });
    assert.deepEqual(sockets[1].sent[0].d.presence.activities, []);
});

test("the timer starts it, and leaves it alone while it runs", async t => {
    clock(t);
    const bot = newBot();
    const env: any = { BOT: { idFromName: (name: string) => name, get: () => ({ fetch: () => bot.fetch() }) } };
    await worker.scheduled(null, env);
    assert.equal(alarm, START);
    alarm = START + 40_000;
    await worker.scheduled(null, env);
    assert.equal(alarm, START + 40_000);
    alarm = START - 600_000; // stuck
    await worker.scheduled(null, env);
    assert.equal(alarm, START);
});

/** Its calls to Discord that change something, as "PATCH /users/@me" */
const changes = () => discord.filter(c => c.method !== "GET").map(c => `${c.method} ${c.path}`);
/** Lets it run for a while */
async function run(t: any, bot: StatusBot, ms: number) {
    for (const end = Date.now() + ms; Date.now() < end;) { await due(t, bot); await sockets.at(-1)!.get({ op: 11 }); }
}

test("posts the stats card and sets the banner once", async t => {
    clock(t);
    const bot = await connected();
    await run(t, bot, 3 * 3_600_000);
    assert.deepEqual(changes(), ["POST /channels/9/messages", "PATCH /users/@me"]);
    const card = discord.find(c => c.method === "POST")!.body, json = JSON.stringify(card);
    assert.equal(card.flags, 1 << 15);
    assert.deepEqual(card.allowed_mentions, { parse: [] });
    assert.match(json, /badges\/card\.png\?v=\d+"/);
    assert.match(json, /"Get MedalMod".*"Get Medaltv-Linux"/);
    assert.match(json, new RegExp(`<t:${Date.parse(stats.updated) / 1000}:R>`));
    assert.equal(discord.at(-1)!.body.banner, "data:image/png;base64,AQID");
});

test("every day it changes the same card, and the banner only with other numbers", async t => {
    clock(t);
    const bot = await connected();
    await run(t, bot, 60_000);
    discord = [];
    stats.updated = "2026-12-26T05:53:00Z";
    await run(t, bot, 3_700_000);
    assert.deepEqual(changes(), ["PATCH /channels/9/messages/3"]);
    discord = [];
    stats = { ...stats, updated: "2026-12-27T05:53:00Z", medalmod: { ...stats.medalmod, installs: "~230" } };
    await run(t, bot, 3_700_000);
    assert.deepEqual(changes(), ["PATCH /channels/9/messages/3", "PATCH /users/@me"]);
});

test("finds its card again without its storage, and posts a new one when it's deleted", async t => {
    clock(t);
    messages.unshift({ id: "3", author: { id: "7" }, flags: 1 << 15 });
    const bot = await connected();
    await run(t, bot, 60_000);
    assert.equal(changes()[0], "PATCH /channels/9/messages/3");
    discord = [];
    messages = [];
    stats.updated = "2026-12-26T05:53:00Z";
    await run(t, bot, 3_700_000);
    assert.deepEqual(changes(), ["PATCH /channels/9/messages/3", "POST /channels/9/messages"]);
});

test("stays connected when Discord refuses the card, and tries again an hour later", async t => {
    clock(t);
    refuse = "/channels";
    const bot = await connected();
    await run(t, bot, 30 * 60_000);
    assert.deepEqual(discord.map(c => c.path), ["/channels/9/messages?limit=50", "/users/@me"], "the banner still goes through");
    refuse = "";
    await run(t, bot, 40 * 60_000);
    assert.equal(changes().at(-1), "POST /channels/9/messages");
    assert.equal(sockets.length, 1);
});
