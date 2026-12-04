import assert from "node:assert/strict";
import { test } from "node:test";

import { accentChoices, accentOf, BUILTIN_THEMES, builtinTheme, builtinThemeCss, isBuiltinTheme } from "../src/shared/builtinThemes.ts";

test("built-in themes have unique ids that never look like a theme file", () => {
    const ids = BUILTIN_THEMES.map(t => t.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every(id => isBuiltinTheme(id) && !id.endsWith(".css")));
    assert.ok(!isBuiltinTheme("catppuccin-mocha.css"));
    // Catppuccin keeps its ids, so settings from before stay valid
    for (const f of ["latte", "frappe", "macchiato", "mocha"]) assert.ok(isBuiltinTheme(`catppuccin-${f}`));
});

test("every theme has all its colours, and its default accent and roles exist", () => {
    for (const t of BUILTIN_THEMES) {
        assert.equal(Object.keys(t.colours).length, 12, t.id);
        assert.ok(Object.values(t.colours).every(c => /^#[0-9a-f]{6}$/.test(c)), t.id);
        assert.ok(t.defaultAccent in t.accents, t.id);
        for (const r of Object.values(t.roles)) assert.ok(r in t.accents, `${t.id}: ${r}`);
        assert.ok(accentChoices(t).length >= 6, t.id);
    }
});

test("a theme sets Medal's colours from its palette and the chosen accent", () => {
    const css = builtinThemeCss("catppuccin-mocha", "pink");
    assert.ok(css.includes("--theme-base:#1e1e2e"));
    assert.ok(css.includes("--theme-accent:#f5c2e7"));
    // Catppuccin's own variable names stay, for QuickCSS
    assert.ok(css.includes("--ctp-base:var(--theme-base)") && css.includes("--ctp-accent:var(--theme-accent)"));
    assert.ok(css.includes("--color-second-layer:var(--theme-base)"));
    assert.ok(css.includes("--color-brand-primary-400:var(--theme-accent)"));
    assert.ok(css.includes("--color-danger-500:var(--theme-red)"));
    for (const step of [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]) assert.ok(css.includes(`--color-brand-primary-${step}:`), String(step));
    // an accent the theme doesn't have falls back to its own
    assert.equal(accentOf(builtinTheme("nord")!, "mauve"), "frost");
    assert.ok(builtinThemeCss("nord", "mauve").includes("--theme-accent:#88c0d0"));
    assert.ok(!builtinThemeCss("nord").includes("--ctp-"));
    assert.ok(builtinThemeCss("rose-pine-dawn").includes("titlebar/icons"));
    assert.equal(builtinThemeCss("unknown"), "");
});
