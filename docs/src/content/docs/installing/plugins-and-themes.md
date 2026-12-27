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

## From the plugin store

The easiest way to get more plugins:

1. In Medal, go to **Settings > MedalMod > Plugins** and open the **Browse** tab.
2. Click **Install** on a plugin. It's switched on and starts right away. Plugins that run code on your PC or change Medal's code ask you to **Restart Medal** first.
3. When a plugin you installed has a new version, the **Browse** tab shows a count and the plugin an **Update** button.

Store plugins come from [MedalMod-Plugins](https://github.com/Dave-Swagten/MedalMod-Plugins). Each one is checked and tried in Medal by a maintainer before it's listed, and MedalMod refuses a download whose checksum doesn't match the store's. **Remove** deletes it again. Store plugins show up under **Your plugins** with a *From the store* tag.

Made a plugin others would like? [Publish it in the store](https://github.com/Dave-Swagten/MedalMod-Plugins/blob/main/CONTRIBUTING.md).

## Plugins from a file

1. In Medal, go to **Settings > MedalMod > Plugins**.
2. Click **Plugins folder** and put the plugin's `.js` file there.
3. It shows up under **Your plugins**, below the built-in ones, right away. Editing or deleting the file updates the list too.
4. Turn it on with its switch. If the plugin changes Medal's code or runs code on your PC, it's tagged **Restart Medal to finish loading** and a **Restart Medal** button appears; click it.

Plugins tagged **Runs code on your PC** run [native code](/MedalMod/plugins/native/): code outside Medal's window with full access to your PC. Turning one on asks you to confirm first.

A plugin file that has a syntax error or crashes is skipped, and the rest of Medal and MedalMod keep working. To see why, click **Share logs** on the **Overview** page: the file it makes lists the problems MedalMod found.

## Built in

MedalMod comes with these, under **Settings > MedalMod**:

- **AdBlock** (on by default) removes Medal's ads and the space around them.
- **NoTelemetry** (on by default) stops Medal sending analytics, session recordings and crash reports. Medal's feature flags still load.
- **ClipFolderImport** adds clips that other recorders save into a folder to your library.
- **ArrowSeek**: in the clip player, <kbd>←</kbd> and <kbd>→</kbd> skip back and forward (5 seconds by default, you can change it), and <kbd>↑</kbd> and <kbd>↓</kbd> go to the previous and next clip.
- **ChatGifs**: paste a GIF link in Medal's chat and it's sent as the GIF, which everyone in the chat sees, with or without MedalMod. GIF links others send show as the GIF to you. Works with links from GIPHY and Tenor, and from KLIPY if you copy the image's address (`static.klipy.com`). Links from other sites stay links, as Medal doesn't show pictures from those. To find the GIF, a link you send or see is looked up at Tenor or loaded from that site.
- **OfflinePlayback**: clips saved on your PC already play without internet. Clips that only live on Medal's servers can't, and normally just keep loading; with this on, the player tells you so.
- **BulkDownload** (on by default): **Library > More > Bulk download** downloads your clips from Medal's cloud in one go. Pick the years (or just this year) and the games, then a folder. Clips that fail are tried again a few times, and running it again only downloads what's missing.
- **LinuxPresence** (Linux only, on by default): your Discord status says "with Medal on Linux", and Medal's **Download Medal** button becomes **Get Medal on Linux**, linking to Medaltv-Linux; clicking the game or Medal icon goes there too. Discord only shows the buttons to others, not to you.
- **Themes** on the **Themes** page: OLED, Catppuccin (Latte, Frappé, Macchiato, Mocha), Nord, Dracula, Gruvbox, Tokyo Night, Rosé Pine and Rosé Pine Dawn. Click one to use it, or **Medal** for Medal's own colours. Each theme has its own accent colours to pick from.

The **Overview** page also has:

- **Start Medal on**: the page Medal opens on when it starts, like Library, Favorites or Games. *Medal's default* leaves it to Medal.
- **What's new**: the release notes of recent MedalMod versions. On Linux it opens on Medaltv-Linux's, with a switch to MedalMod's.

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
