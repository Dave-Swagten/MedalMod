---
title: Writing Themes
description: Restyle Medal with CSS.
sidebar:
    order: 8
---

A theme is a plain `.css` file. Put it in `%APPDATA%\MedalMod\themes`, turn it on under **Settings > MedalMod > Themes**, and it applies to Medal's main window. Themes reload whenever you save the file, so you can edit and watch the result live.

For small personal tweaks, use **Settings > MedalMod > QuickCSS** instead of a theme file.

While a built-in theme is on, its palette is available as variables, so QuickCSS can use the same colours: `--theme-base`, `--theme-mantle`, `--theme-crust`, `--theme-surface0` to `--theme-surface2`, `--theme-overlay0` to `--theme-overlay2`, `--theme-text`, `--theme-subtext0`, `--theme-subtext1`, `--theme-accent` (the accent you picked), and each of the theme's accent colours by name (for example `--theme-red`). The Catppuccin themes also set the same colours as `--ctp-*` (`--ctp-base`, `--ctp-mauve`, `--ctp-accent` and so on).

## Medal's colors

Medal defines its colors as CSS variables, so the easiest way to recolor Medal is to override them:

```css title="lime-to-pink.css"
:root {
    /* Medal's brand color: buttons, links, highlights */
    --color-brand-primary-400: #ff6ec7;

    /* background layers, from back to front */
    --color-first-layer: #120a14;
    --color-second-layer: #1c1020;
    --color-third-layer: #26162b;

    /* text */
    --color-foreground-0: #fff5fb;
    --color-foreground-300: #d6b4c9;
}
```

Useful variables:

| Variable | Used for |
|---|---|
| `--color-brand-primary-400` (and other `-brand-primary-` shades) | Medal's accent color |
| `--color-first-layer`, `--color-second-layer`, `--color-third-layer` | Background layers; cards and the settings sidebar use the higher layers |
| `--color-foreground-0` | Main text |
| `--color-foreground-300`, `--color-foreground-500` | Secondary and muted text |
| `--color-danger-500` | Errors and destructive actions |

Medal has well over a hundred `--color-` variables. To see them all, open [DevTools](/MedalMod/medal-code/find-code/#opening-devtools), select the `<html>` element, and look through the **Styles** panel.

## Targeting specific elements

Medal is styled with utility classes like `bg-second-layer` and `text-foreground-0`. These are shared by many elements, so they're poor targets on their own. Better options:

- Attributes that describe the element, like `[data-shape="settings-filled"]` on icons, or `[id]` on setting rows
- Element structure, like `nav a` or `[role="dialog"]`

Inspect the element you want to change with DevTools to see what you can target.

:::tip
Medal's styles often win on specificity. If your rule doesn't apply, make the selector more specific, or as a last resort add `!important`.
:::

## Sharing a theme

A theme is just the `.css` file. Give it a clear file name, since the name (without `.css`) is what people see in the themes list.
