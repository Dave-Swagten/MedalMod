import assert from "node:assert/strict";
import { test } from "node:test";

import { shortPath } from "../src/shared/shortPath.ts";

test("short paths stay, long ones keep their last folders", () => {
    assert.equal(shortPath("/home/you/Videos"), "/home/you/Videos");
    assert.equal(shortPath("/home/someone/Videos/Recordings/OBS"), "…/Videos/Recordings/OBS");
    assert.equal(shortPath("C:\\Users\\someone\\Videos\\Recordings"), "…\\someone\\Videos\\Recordings");
    // the last folder is never cut here; the settings row does that
    assert.equal(shortPath("/mnt/a-folder-with-a-very-long-name-indeed"), "…/a-folder-with-a-very-long-name-indeed");
});
