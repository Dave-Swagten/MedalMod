import assert from "node:assert/strict";
import { test } from "node:test";

import { onLinux, patchSetActivity, REPO_URL } from "../src/plugins/linuxPresence/index.ts";
import { availableHere } from "../src/shared/definePlugin.ts";

// the shape of Medal's activity (our own example values)
const medal = {
    name: "Counter-Strike 2 with Medal",
    details: "Playing Counter-Strike 2",
    state: "with Medal",
    smallImageText: "Medal",
    largeImageUrl: "https://medal.tv/games/counter-strike-2",
    smallImageUrl: "https://medal.tv",
    buttons: [{ label: "Follow on Medal", url: "https://medal.tv/u/someone" }, { label: "Download Medal", url: "https://medal.tv" }],
};

test("says it's on Linux and swaps the download button for the repo", () => {
    const out = onLinux(medal);
    assert.equal(out.state, "with Medal on Linux");
    assert.equal(out.smallImageText, "Medal on Linux");
    assert.equal(out.details, medal.details);
    assert.deepEqual(out.buttons, [medal.buttons[0], { label: "Get Medal on Linux", url: REPO_URL }]);
    assert.equal(out.largeImageUrl, REPO_URL);
    assert.equal(out.smallImageUrl, REPO_URL);
    assert.equal(medal.state, "with Medal", "Medal's own object is left alone");
});

test("never more than two buttons, never twice, and only once on Linux", () => {
    assert.equal(onLinux(onLinux(medal)).state, "with Medal on Linux");
    assert.equal(onLinux(onLinux(medal)).buttons?.length, 2);
    assert.deepEqual(onLinux({ state: "x" } as { state: string; buttons?: { label: string; url: string; }[] }).buttons, [{ label: "Get Medal on Linux", url: REPO_URL }]);
    const two = { buttons: [{ label: "A", url: "https://a" }, { label: "B", url: "https://b" }] };
    assert.deepEqual(onLinux(two).buttons?.map(b => b.label), ["A", "Get Medal on Linux"]);
});

test("the button and icon links can be turned off", () => {
    assert.deepEqual(onLinux(medal, { button: false }).buttons, medal.buttons);
    const out = onLinux(medal, { iconLinks: false });
    assert.equal(out.largeImageUrl, medal.largeImageUrl);
    assert.equal(out.smallImageUrl, medal.smallImageUrl);
});

// a stand-in with the shape of Medal's DiscordBridge (our own code, not Medal's)
const bridge = "this.setActivity=async e=>{const t=this.connection.rpcUser;return t.send(e)}";

test("Medal's setActivity asks the hook first", () => {
    const patched = patchSetActivity(bridge);
    assert.notEqual(patched, bridge);
    const sent: any[] = [];
    const self: any = { connection: { rpcUser: { send: (a: any) => sent.push(a) } } };
    new Function(patched).call(self);
    (globalThis as any).__medalModLinuxPresence = (a: any) => ({ ...a, state: "hooked" });
    try {
        self.setActivity({ state: "with Medal" });
        assert.deepEqual(sent, [{ state: "hooked" }]);
    } finally {
        delete (globalThis as any).__medalModLinuxPresence;
    }
    self.setActivity({ state: "plain" });
    assert.deepEqual(sent[1], { state: "plain" }, "without the hook Medal's status goes through");
});

test("leaves Medal's code alone when it changed", () => {
    assert.equal(patchSetActivity("function x(){}"), "function x(){}");
});

test("Linux-only plugins don't exist on Windows", () => {
    const plugin = { name: "X", description: "", platforms: ["linux" as const] };
    assert.ok(availableHere(plugin, "linux"));
    assert.ok(!availableHere(plugin, "win32"));
    assert.ok(availableHere({ name: "Y", description: "" }, "win32"));
});
