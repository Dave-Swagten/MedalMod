import assert from "node:assert/strict";
import { test } from "node:test";

import { medalErrors, problems, redactor, reportText, shorten, stamp, usefulLines } from "../src/main/logText.ts";
import { problemsIn } from "../src/shared/logProblems.ts";

const windows = redactor({ home: "C:\\Users\\Dave", user: "Dave", host: "DAVE-PC" });
const linux = redactor({ home: "/home/dave", user: "dave", host: "dave-tower" });

test("home folders, the user and the computer", () => {
    assert.equal(windows("C:\\Users\\Dave\\Videos\\x.mp4"), "~\\Videos\\x.mp4");
    assert.equal(windows("file:///C:/Users/dave/AppData/x.js:1:2"), "file:///~/AppData/x.js:1:2");
    assert.equal(windows('{"path":"C:\\\\Users\\\\Dave\\\\x"}'), '{"path":"~\\\\x"}');
    assert.equal(windows("D:\\Users\\anna\\x by dave on dave-pc"), "D:\\Users\\<user>\\x by <user> on <computer>");
    assert.equal(linux("/home/dave/x, /home/anna/x on dave-tower, davenport"), "~/x, /home/<user>/x on <computer>, davenport");
    assert.equal(redactor({ home: "/home/medal", user: "medal", host: "fedora" })("[MedalMod] medal on fedora"), "[MedalMod] medal on fedora");
});

test("accounts, secrets and addresses", () => {
    for (const [text, expected] of [
        ["mail dave@example.com", "mail <email>"],
        ["GET https://medal.tv/api/x?auth=abc failed", "GET https://medal.tv/api/x?<removed> failed"],
        ["Authorization: Bearer abc.def-123", "Authorization: <removed>"],
        ['{"token":"abc","userId":12345,"displayName":"Big D","fps":60}', '{"token":"<removed>","userId":"<removed>","displayName":"<removed>","fps":60}'],
        ["token: undefined", "token: undefined"],
        ["https://medal.tv/users/12345/clips", "https://medal.tv/users/<id>/clips"],
        ["jwt eyJhbGciOi.eyJzdWIiOi.c2ln end", "jwt <removed> end"],
        ["id 123e4567-e89b-12d3-a456-426614174000", "id <id>"],
        ["from 192.168.1.20:8080 to 127.0.0.1:9000", "from <ip>:8080 to 127.0.0.1:9000"],
        ["via 2001:db8::ff00:42:8329 at 14:02:33", "via <ip> at 14:02:33"],
        ["Medal 2652.761.1, Chrome 140.0.7339.41", "Medal 2652.761.1, Chrome 140.0.7339.41"],
        ["mac AA:BB:CC:DD:EE:FF", "mac <device>"],
    ]) assert.equal(linux(text), expected);
});

const RUN = [
    "10:00:00 [MedalMod] Starting up...",
    "10:00:01 [MedalMod] NoTelemetry blocked https://a.b/c",
    "10:00:02 [MedalMod] Patch by AdBlock had no effect: /x/",
    "10:00:03 [MedalMod] Patch by AdBlock had no effect: /x/",
    "10:00:04 [MedalMod] Failed to start Foo Error: boom",
    "    at start (/home/dave/x.js:1:2)",
].join("\r\n");

test("a run's lines: repeats counted, noise left out", () => {
    const lines = usefulLines(RUN, linux);
    assert.deepEqual(lines, [
        "10:00:00 [MedalMod] Starting up...",
        "10:00:02 [MedalMod] Patch by AdBlock had no effect: /x/  (2 times)",
        "10:00:04 [MedalMod] Failed to start Foo Error: boom",
        "    at start (~/x.js:1:2)",
    ]);
    assert.deepEqual(problems([lines, lines]), ["[MedalMod] Patch by AdBlock had no effect: /x/  (4 times)", "[MedalMod] Failed to start Foo Error: boom  (2 times)"]);
    assert.deepEqual(problems([["a failed"], ["b failed  (9 times)", "a failed"]]), ["a failed  (2 times)", "b failed  (9 times)  [last run only]"]);
    const long = shorten(Array.from({ length: 5000 }, (_, i) => `line ${i}`));
    assert.ok(long.length < 500 && long[0] === "line 0" && long.at(-1) === "line 4999");
});

test("Medal's own errors: recent ones, once each", () => {
    const file = [
        "", "NEW LOGS STARTING Thu Dec 31 2026 production/1.2.3", "",
        "[12-01 10:00:00.200] [Main] [ERROR] old",
        "[12-31 10:00:00.200] [Main] [ERROR] no login for dave@example.com", "",
        "NEW LOGS STARTING Fri Jan 1 2027 production/1.2.3", "",
        "[01-01 10:00:00.200] [Main] [ERROR] no login for dave@example.com",
        "[01-01 11:00:00.200] [Renderer] [ERROR] boom", "    at x (/home/dave/x.js:1)",
    ].join("\r\n");
    assert.deepEqual(medalErrors([file, ""], linux, new Date(2027, 0, 1, 12).getTime()), [
        "01 Jan 10:00  no login for <email>  (2 times)",
        "01 Jan 11:00  boom | at x (~/x.js:1)",
    ]);
});

test("the file has every part, redacted, and works with nothing saved", () => {
    const text = reportText({ system: [["System", "Windows 11"]], medalMod: ["Plugins on     AdBlock"], runs: [RUN, "10:00:00 [MedalMod] before"], errors: [] }, linux);
    for (const part of ["System         Windows 11", "PROBLEMS FOUND", "Plugins on     AdBlock", "THIS RUN", "LAST RUN", "[MedalMod] before"]) assert.ok(text.includes(part), part);
    assert.ok(!text.includes("dave"));
    assert.deepEqual(problemsIn(text), ["[MedalMod] Patch by AdBlock had no effect: /x/  (2 times)", "[MedalMod] Failed to start Foo Error: boom"]);
    assert.deepEqual(problemsIn(reportText({ system: [], medalMod: [], runs: ["10:00:00 [MedalMod] fine"], errors: [] }, linux)), []);
    assert.ok(reportText({ system: [], medalMod: [], runs: [], errors: [] }, linux).includes("Nothing saved."));
    assert.equal(stamp(new Date(2026, 0, 2, 3, 4)), "20260102-0304");
});
