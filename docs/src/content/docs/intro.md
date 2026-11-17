---
title: Introduction
description: What MedalMod is and what these docs cover.
---

MedalMod is a client mod for the [Medal](https://medal.tv) desktop app. It adds a plugin system, themes and a **MedalMod** category to Medal's settings, without changing any of Medal's files on disk.

If you just want to use MedalMod, head to [Installing MedalMod](/installing/). If you want to build plugins or themes, you're in the right place.

These docs cover:

- Installing MedalMod with the patcher, and building it from source
- Adding plugins and themes made by others
- The plugin structure and the APIs MedalMod gives you
- Writing patches that change Medal's code
- Using Medal's own UI components in your plugins
- Writing themes
- Finding your way around Medal's code with DevTools

## How MedalMod works, in short

Medal is an [Electron](https://www.electronjs.org) app: a desktop app built with web technologies. Its interface is a React app made of many small JavaScript files ("chunks").

MedalMod starts before Medal does, then hands control to Medal's real code. Along the way it:

1. **Patches Medal's code as it loads.** Every chunk Medal loads passes through MedalMod, which applies the patches of your enabled plugins. Patches are regular-expression replacements, so they keep working across Medal updates as long as the code they target stays the same.
2. **Runs plugin code in Medal's window.** Plugins can start and stop at runtime, use Medal's own React, and build UI from Medal's components.
3. **Applies themes.** Theme files and QuickCSS are injected into Medal's window and reload live when you save them.

Read [How Medal's code is structured](/medal-code/) for the details.
