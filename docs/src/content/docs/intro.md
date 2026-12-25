---
title: Introduction
description: What MedalMod is and what these docs cover.
---

MedalMod is an unofficial client mod for the [Medal](https://medal.tv) desktop app. It adds a plugin system, themes and a **MedalMod** category to Medal's settings, without changing what's in any of Medal's files.

- **Use it:** [install MedalMod](/MedalMod/installing/), then [add plugins and themes](/MedalMod/installing/plugins-and-themes/). On Linux, [medaltv-linux](https://github.com/Dave-Swagten/medaltv-linux) installs Medal with MedalMod.
- **Build for it:** start with [Basic Plugin Setup](/MedalMod/plugins/) or [Writing Themes](/MedalMod/plugins/themes/).

For questions, help and plugin ideas, join the [MedalMod Discord](https://discord.gg/mXCenfP9kk).

:::caution
MedalMod is unofficial: it is not made, endorsed or supported by Medal. Modifying the Medal app may go against [Medal's Terms](https://medal.tv/terms), under which Medal can suspend or delete accounts. Use it at your own risk, and report problems to MedalMod, not to Medal's support.
:::

## How MedalMod works, in short

Medal is an [Electron](https://www.electronjs.org) app: a desktop app built with web technologies. Its interface is a React app made of many small JavaScript files ("chunks").

MedalMod starts before Medal does, then hands control to Medal's real code. Along the way it:

1. **Patches Medal's code as it loads.** Every chunk Medal loads passes through MedalMod, which applies the patches of your enabled plugins. Patches are regular-expression replacements, so they keep working across Medal updates as long as the code they target stays the same.
2. **Runs plugin code in Medal's window.** Plugins can start and stop at runtime, use Medal's own React, and build UI from Medal's components.
3. **Applies themes.** Theme files and QuickCSS are injected into Medal's window and reload live when you save them.

Read [How Medal's code is structured](/MedalMod/medal-code/) for the details.
