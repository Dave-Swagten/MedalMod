/**
 * The Discord bot: how many active installs MedalMod and Medaltv-Linux have, in its status, its profile's banner and
 * the stats card in a channel. Runs on Cloudflare Workers' free plan.
 *
 * A bot only has a status while it's connected to Discord, and a Worker stops after each request. So a Durable Object
 * keeps the connection: its alarm goes off before every heartbeat Discord wants, which also keeps the object going,
 * and connects again when the connection is gone. The Worker's cron trigger starts it, and again if it ever stops.
 */

const GATEWAY = "wss://gateway.discord.gg/?v=10&encoding=json";
const API = "https://discord.com/api/v10";
/** The numbers and pictures that .github/workflows/installs-badge.yml makes every day */
const FILES = "https://raw.githubusercontent.com/Dave-Swagten/MedalMod/badges";
const GET_MEDALMOD = "https://github.com/Dave-Swagten/MedalMod#-install", GET_LINUX = "https://github.com/Dave-Swagten/Medaltv-Linux#-install";
/** Discord's flag for a message made of components (the card) */
const COMPONENTS = 1 << 15;

const MINUTE = 60_000, STATS_EVERY = 60 * MINUTE;
/** Discord resets a bot's token after 1000 logins in a day: at most 864 with this between them, however it goes wrong */
const LOGIN_EVERY = 100_000, LOGIN_AFTER_WRONG_TOKEN = 10 * MINUTE;

interface Storage {
    get(key: string): Promise<unknown>;
    put(key: string, value: unknown): Promise<void>;
    getAlarm(): Promise<number | null>;
    setAlarm(at: number): Promise<void>;
}
interface Env { DISCORD_TOKEN?: string, STATS_CHANNEL: string }
interface Project { installs: string, downloads: string, version: string }
/** stats.json */
interface Stats { updated: string, medalmod: Project, linux: Project }

export class StatusBot {
    storage: Storage;
    token: string | undefined;
    ws: WebSocket | null = null;
    ready = false;
    seq: number | null = null;
    answered = true;
    beatEvery = 41_250;
    channel: string;
    userId = "";
    stats: Stats | null = null;
    statsAt = -Infinity;
    /** Just read: the banner and the card may need them */
    fresh = false;

    constructor(ctx: { storage: Storage }, env: Env) {
        this.storage = ctx.storage;
        this.token = env.DISCORD_TOKEN;
        this.channel = env.STATS_CHANNEL;
    }

    /** From the cron trigger: starts the alarms, unless they're going */
    async fetch() {
        const at = await this.storage.getAlarm();
        if (at === null || at < Date.now() - 2 * MINUTE) await this.storage.setAlarm(Date.now());
        return new Response("ok");
    }

    async alarm() {
        try {
            if (this.ws) this.heartbeat();
            if (!this.ws) await this.connect();
            else if (this.ready) {
                if (await this.readStats()) this.send(3, this.presence());
                if (this.fresh) {
                    this.fresh = false;
                    await this.updateCard().catch(e => console.warn("card:", e));
                    await this.updateBanner().catch(e => console.warn("banner:", e));
                }
            }
        } catch (e) { console.warn("status:", e); }
        // (a second early: an alarm can be a little late)
        await this.storage.setAlarm(Date.now() + this.beatEvery - 1000);
    }

    heartbeat() {
        if (!this.ready) return this.drop("no answer to the login");
        if (!this.answered) return this.drop("no answer to the last heartbeat");
        this.answered = false;
        this.send(1, this.seq);
    }

    async connect() {
        if (!this.token) return console.warn("DISCORD_TOKEN isn't set yet");
        if (Date.now() < Number(await this.storage.get("nextLogin") ?? 0)) return;
        await this.storage.put("nextLogin", Date.now() + LOGIN_EVERY);
        await this.readStats();
        const ws = this.ws = new WebSocket(GATEWAY);
        this.ready = false;
        this.answered = true;
        this.seq = null;
        ws.addEventListener("message", e => this.ws === ws ? this.message(JSON.parse(String(e.data))) : undefined);
        ws.addEventListener("close", e => this.ws === ws ? this.closed(e.code, e.reason) : undefined);
        ws.addEventListener("error", () => this.ws === ws ? this.closed(0, "connection error") : undefined);
    }

    async message({ op, d, s, t }: { op: number, d?: any, s?: number, t?: string }) {
        if (s) this.seq = s;
        if (op === 10) {
            this.beatEvery = d.heartbeat_interval;
            const name = "medalmod-status";
            this.send(2, { token: this.token, intents: 0, properties: { os: "linux", browser: name, device: name }, presence: this.presence() });
            // the first heartbeat, at a random moment as Discord asks
            await this.storage.setAlarm(Date.now() + 5000 + Math.random() * (this.beatEvery - 6000));
        } else if (op === 0 && t === "READY") {
            this.ready = true;
            this.userId = d.user.id;
            console.log("connected:", this.status());
        } else if (op === 1) this.send(1, this.seq);
        else if (op === 11) this.answered = true;
        else if (op === 7 || op === 9) {
            this.drop(op === 7 ? "Discord asked to connect again" : "Discord ended the session");
            await this.storage.setAlarm(Date.now() + 1000);
        }
    }

    async closed(code: number, reason: string) {
        console.warn("disconnected:", code, reason);
        this.ws = null;
        if (code === 4004) await this.storage.put("nextLogin", Date.now() + LOGIN_AFTER_WRONG_TOKEN);
        await this.storage.setAlarm(Date.now() + 1000);
    }

    drop(why: string) {
        console.warn("connecting again:", why);
        const ws = this.ws;
        this.ws = null;
        ws?.close(4000);
    }

    send(op: number, d: unknown) { this.ws?.send(JSON.stringify({ op, d })); }

    /** Reads the numbers once an hour; true if the status changed. When they can't be read, they stay as they are. */
    async readStats() {
        if (Date.now() - this.statsAt < STATS_EVERY) return false;
        this.statsAt = Date.now();
        const answer = await fetch(`${FILES}/stats.json`, { signal: AbortSignal.timeout(10_000) }).catch(() => null);
        const stats: Stats | null = answer?.ok ? await answer.json().catch(() => null) : null;
        if (!stats?.updated || !stats.medalmod?.installs || !stats.linux?.installs) {
            this.statsAt -= STATS_EVERY - 5 * MINUTE; // again in 5 minutes
            return false;
        }
        const before = this.status();
        this.stats = stats;
        this.fresh = true;
        return this.status() !== before;
    }

    /** Short enough for the member list, which cuts off longer ones */
    status() {
        if (!this.stats) return null;
        const [medalmod, linux] = [this.stats.medalmod, this.stats.linux].map(p => p.installs.replace("~", ""));
        return `🏅 ${medalmod} · 🐧 ${linux} installs`;
    }

    presence() {
        const state = this.status();
        return { since: null, status: "online", afk: false, activities: state ? [{ type: 4, name: "Custom Status", state }] : [] };
    }

    /** Calls Discord; null if what it's about isn't there */
    async api(method: string, path: string, body?: object): Promise<any> {
        const answer = await fetch(API + path, {
            method, body: body && JSON.stringify(body), signal: AbortSignal.timeout(20_000),
            headers: { "Authorization": `Bot ${this.token}`, "Content-Type": "application/json", "User-Agent": "DiscordBot (https://github.com/Dave-Swagten/MedalMod, 1.0)" },
        });
        if (answer.status === 404) return null;
        if (!answer.ok) throw new Error(`${method} ${path}: ${answer.status} ${(await answer.text()).slice(0, 300)}`);
        return answer.json();
    }

    /** The stats card: one message that's changed when there are new numbers (every day), so it pings no one */
    async updateCard() {
        const { updated } = this.stats!;
        if (await this.storage.get("card") === updated) return;
        const time = Math.floor(Date.parse(updated) / 1000), messages = `/channels/${this.channel}/messages`;
        const { medalmod, linux } = this.stats!;
        const button = (label: string, url: string) => ({ type: 2, style: 5, label, url });
        const card = {
            flags: COMPONENTS,
            allowed_mentions: { parse: [] },
            attachments: [],
            components: [{
                type: 17, accent_color: 0xb8e63c, components: [
                    // (Discord keeps a picture by its address, so each day has its own)
                    { type: 12, items: [{ media: { url: `${FILES}/card.png?v=${time}` }, description: `Active installs: MedalMod ${medalmod.installs}, Medaltv-Linux ${linux.installs}` }] },
                    { type: 1, components: [button("Get MedalMod", GET_MEDALMOD), button("Get Medaltv-Linux", GET_LINUX)] },
                    { type: 10, content: `-# Updated <t:${time}:R>` },
                ],
            }],
        };
        const id = await this.storage.get("cardId")
            ?? (await this.api("GET", `${messages}?limit=50`))?.find((m: any) => m.author.id === this.userId && m.flags & COMPONENTS)?.id;
        const message = id && await this.api("PATCH", `${messages}/${id}`, card) ? { id } : await this.api("POST", messages, card);
        if (!message) throw new Error(`channel ${this.channel} isn't there`);
        await this.storage.put("cardId", message.id);
        await this.storage.put("card", updated);
    }

    /** The banner on the bot's profile, only when its numbers changed: Discord limits how often */
    async updateBanner() {
        const status = this.status();
        if (await this.storage.get("banner") === status) return;
        const answer = await fetch(`${FILES}/banner.png`, { signal: AbortSignal.timeout(20_000) });
        if (!answer.ok) throw new Error(`banner.png: ${answer.status}`);
        let bytes = "";
        for (const byte of new Uint8Array(await answer.arrayBuffer())) bytes += String.fromCharCode(byte);
        await this.api("PATCH", "/users/@me", { banner: `data:image/png;base64,${btoa(bytes)}` });
        await this.storage.put("banner", status);
    }
}

interface Namespace { idFromName(name: string): unknown; get(id: any): { fetch(url: string): Promise<unknown> } }

export default {
    async scheduled(_: unknown, { BOT }: { BOT: Namespace }) {
        await BOT.get(BOT.idFromName("bot")).fetch("https://bot/");
    },
};
