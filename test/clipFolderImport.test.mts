import assert from "node:assert/strict";
import { test } from "node:test";

import { waitUntilWritten } from "../src/plugins/clipFolderImport/index.ts";

test("waits until the file size stops changing", async () => {
    const sizes = [0, 100, 250, 250];
    let reads = 0;
    await waitUntilWritten("clip.mp4", async () => sizes[Math.min(reads++, sizes.length - 1)], 1);
    assert.equal(reads, 4);
});

test("gives up when the file disappears", async () => {
    await assert.rejects(waitUntilWritten("gone.mp4", async () => { throw new Error("ENOENT"); }, 1));
});
