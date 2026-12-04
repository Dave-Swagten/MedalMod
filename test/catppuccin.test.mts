import assert from "node:assert/strict";
import { test } from "node:test";

import { BUILTIN_THEMES, catppuccinCss, isBuiltinTheme } from "../src/shared/catppuccin.ts";

test("four flavours, none of which looks like a theme file", () => {
    assert.deepEqual(BUILTIN_THEMES.map(t => t.name), ["Catppuccin Latte", "Catppuccin Frappé", "Catppuccin Macchiato", "Catppuccin Mocha"]);
    assert.ok(BUILTIN_THEMES.every(t => isBuiltinTheme(t.id) && !t.id.endsWith(".css")));
    assert.ok(!isBuiltinTheme("catppuccin-mocha.css"));
});

test("a flavour sets Medal's colours from its palette and the chosen accent", () => {
    const css = catppuccinCss("catppuccin-mocha", "pink");
    assert.ok(css.includes("--ctp-base:#1e1e2e"));
    assert.ok(css.includes("--ctp-accent:#f5c2e7"));
    assert.ok(css.includes("--color-second-layer:var(--ctp-base)"));
    assert.ok(css.includes("--color-brand-primary-400:var(--ctp-accent)"));
    assert.ok(css.includes("--color-danger-500:var(--ctp-red)"));
    // every step of each scale Medal uses
    for (const step of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) assert.ok(css.includes(`--color-brand-primary-${step}:`), String(step));
    assert.equal(catppuccinCss("catppuccin-latte").match(/--ctp-accent:(#\w+)/)![1], "#8839ef");
    assert.ok(catppuccinCss("catppuccin-frappe", "nonsense").includes("--ctp-accent:#ca9ee6"));
    assert.equal(catppuccinCss("catppuccin-unknown"), "");
});
