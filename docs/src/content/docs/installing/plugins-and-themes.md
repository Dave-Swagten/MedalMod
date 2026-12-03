---
title: Adding Plugins & Themes
description: Install plugins and themes made by other people.
sidebar:
    order: 2
---

MedalMod loads plugins and themes from two folders. You can open both straight from Medal's settings.

:::caution
Plugins run with full access to Medal and your Medal account. Only install plugins from people you trust, and read the code if you can. Themes are plain CSS and can't run code.
:::

## Plugins

1. In Medal, go to **Settings > MedalMod > Plugins**.
2. Click **Open plugins folder** and put the plugin's `.js` file there.
3. Restart Medal. The plugin shows up under **User plugins**.
4. Turn it on with its switch. If the plugin changes Medal's code, a **Restart Medal** button appears; click it.

Plugins marked with a red warning icon run [native code](/MedalMod/plugins/native/): code outside Medal's window with full access to your PC. Turning one on asks you to confirm first.

A plugin file that has a syntax error or crashes is skipped, and the rest of Medal and MedalMod keep working. Check the DevTools console (see [Finding Code](/MedalMod/medal-code/find-code/)) to see why it failed.

## Themes

1. Go to **Settings > MedalMod > Themes**.
2. Click **Open themes folder** and put the theme's `.css` file there. It appears in the list right away.
3. Turn it on with its switch. The theme applies immediately, no restart needed.

Themes reload live whenever their file changes, so you can also edit them in place.

## QuickCSS

QuickCSS is a single CSS file for your own small tweaks. Edit it on the **Themes** page and press **Save** (or <kbd>Ctrl</kbd>+<kbd>S</kbd>), or click **Open in editor** to use your own editor. Changes apply as soon as the file is saved.

QuickCSS is applied after all themes, so it wins when both style the same thing.

## When a plugin stops working

Plugins that change Medal's code depend on that code staying the same. After a Medal update, a plugin's patch may no longer fit. MedalMod then shows a red warning under that plugin on the **Plugins** page, for example *1 patch didn't apply on this Medal version*. The plugin needs an update from its author.
