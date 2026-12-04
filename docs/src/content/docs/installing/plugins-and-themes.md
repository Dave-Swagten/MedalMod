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
2. Click **Plugins folder** and put the plugin's `.js` file there.
3. Restart Medal. The plugin shows up under **Your plugins**, below the built-in ones.
4. Turn it on with its switch. If the plugin changes Medal's code, a **Restart Medal** button appears; click it.

Plugins tagged **Runs code on your PC** run [native code](/MedalMod/plugins/native/): code outside Medal's window with full access to your PC. Turning one on asks you to confirm first.

A plugin file that has a syntax error or crashes is skipped, and the rest of Medal and MedalMod keep working. Check the DevTools console (see [Finding Code](/MedalMod/medal-code/find-code/)) to see why it failed.

## Built in

MedalMod comes with these, under **Settings > MedalMod**:

- **AdBlock** (on by default) removes Medal's ads and the space around them.
- **NoTelemetry** (on by default) stops Medal sending analytics, session recordings and crash reports. Medal's feature flags still load.
- **ClipFolderImport** adds clips that other recorders save into a folder to your library.
- **Catppuccin** themes on the **Themes** page: Latte, Frappé, Macchiato and Mocha, with an accent colour of your choice. Click a flavour to use it, or **Medal** for Medal's own colours. The accent can be picked while a flavour is on.

## Themes

1. Go to **Settings > MedalMod > Themes**.
2. Click **Themes folder** and put the theme's `.css` file there. It appears under **Your themes** right away.
3. Click it to turn it on, and again to turn it off. The theme applies immediately, no restart needed. Your themes go on top of the built-in colours and can be combined.

Themes reload live whenever their file changes, so you can also edit them in place.

## QuickCSS

QuickCSS is a single CSS file for your own small tweaks. Edit it on **Settings > MedalMod > QuickCSS** and press **Save** (or <kbd>Ctrl</kbd>+<kbd>S</kbd>), or click **Open in editor** to use your own editor. Changes apply as soon as the file is saved.

QuickCSS is applied after all themes, so it wins when both style the same thing.

## When a plugin stops working

Plugins that change Medal's code depend on that code staying the same. After a Medal update, a plugin's patch may no longer fit. MedalMod then tags that plugin's card on the **Plugins** page, for example *1 change didn't apply*, and the **Overview** page counts them. The plugin needs an update from its author.
