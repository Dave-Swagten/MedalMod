<p align="center">
  <a href="https://dave-swagten.github.io/MedalMod/"><img src="assets/banner.svg" alt="MedalMod: plugins and themes for the Medal desktop app" width="100%"></a>
</p>

<p align="center">
  <b>An unofficial client mod for the Medal.tv desktop app.</b><br>
  Plugins that change how Medal works, themes that change how it looks, all set up from Medal's own settings.
</p>

<p align="center">
  <a href="https://github.com/Dave-Swagten/MedalMod/releases/latest"><img src="https://img.shields.io/github/v/release/Dave-Swagten/MedalMod?style=flat-square&labelColor=14160f&color=b8e63c&label=release" alt="Latest release"></a>
  <a href="https://github.com/Dave-Swagten/MedalMod/releases"><img src="https://img.shields.io/github/downloads/Dave-Swagten/MedalMod/total?style=flat-square&labelColor=14160f&color=b8e63c" alt="Downloads"></a>
  <a href="https://github.com/Dave-Swagten/MedalMod/releases"><img src="https://img.shields.io/endpoint?url=https%3A%2F%2Fraw.githubusercontent.com%2FDave-Swagten%2FMedalMod%2Fbadges%2Factive-installs.json&style=flat-square" alt="Active installs"></a>
  <a href="https://github.com/Dave-Swagten/MedalMod/stargazers"><img src="https://img.shields.io/github/stars/Dave-Swagten/MedalMod?style=flat-square&labelColor=14160f&color=b8e63c&logo=github&logoColor=white" alt="Stars"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--3.0-b8e63c?style=flat-square&labelColor=14160f" alt="License: GPL-3.0"></a>
  <a href="https://discord.gg/mXCenfP9kk"><img src="https://img.shields.io/badge/Discord-join-5865F2?style=flat-square&labelColor=14160f&logo=discord&logoColor=white" alt="Discord"></a>
</p>

<p align="center">
  <a href="#-install">Install</a> &nbsp;•&nbsp;
  <a href="#-features">Features</a> &nbsp;•&nbsp;
  <a href="#-themes">Themes</a> &nbsp;•&nbsp;
  <a href="#-help">Help</a> &nbsp;•&nbsp;
  <a href="#%EF%B8%8F-contributing">Contributing</a> &nbsp;•&nbsp;
  <a href="https://dave-swagten.github.io/MedalMod/">Docs</a>
</p>

<p align="center">
  <img src="assets/plugins.png" alt="MedalMod's Plugins page inside Medal's settings" width="100%">
</p>

> [!WARNING]
> MedalMod is unofficial, and modifying the Medal app may go against [Medal's Terms](https://medal.tv/terms), under
> which Medal can suspend or delete accounts. Use it at your own risk; see [Legal](#%EF%B8%8F-legal).

## 📦 Install

**🪟 Windows**

1. Download `MedalModPatcher.exe` from the [latest release](https://github.com/Dave-Swagten/MedalMod/releases/latest). It needs the [.NET 8 Desktop Runtime](https://dotnet.microsoft.com/download/dotnet/8.0).
2. Run it and click **Install**.
3. Open Medal's settings: **MedalMod** is at the top.

**🐧 Linux**

Medal has no Linux app. [**medaltv-linux**](https://github.com/Dave-Swagten/medaltv-linux) runs the Windows one and installs MedalMod with it, so there's nothing else to do. [See it in one minute](https://www.youtube.com/watch?v=wJdrtv_thsE).

MedalMod keeps itself up to date and survives Medal's updates, with your settings, plugins and themes intact. To repair or uninstall it, or to find your files, see [Installing MedalMod](https://dave-swagten.github.io/MedalMod/installing/).

## 🧩 Features

- **Plugin store**: install more plugins from the **Browse** tab on the Plugins page. Each one is reviewed and tried in Medal before it's listed.
- **Themes and QuickCSS**: change Medal's colours, or add CSS of your own.
- **Start page**: pick the page Medal opens on, like your library, favorites or games.

These plugins are built in, each with its own switch:

| Plugin | What it does | Default |
| --- | --- | --- |
| **AdBlock** | Removes Medal's ads, and the empty space and "Remove Ads" buttons around them. | On |
| **NoTelemetry** | Stops Medal sending analytics, session recordings and crash reports. | On |
| **BulkDownload** | Downloads lots of clips from your Medal cloud at once, by year and game, under **Library › More › Bulk download**. | On |
| **LinuxPresence** | Linux only. Your Discord status says you're using Medal on Linux, with a link to medaltv-linux. | On |
| **ArrowSeek** | In the clip player, Left and Right skip through the clip, and Up and Down go to the previous and next one. | Off |
| **ChatGifs** | Paste a GIF link from GIPHY or Tenor (or a KLIPY image address) in Medal's chat and it's sent as the GIF. GIF links others send show as the GIF too. | Off |
| **ClipFolderImport** | Adds every video saved into a folder to your Medal library, like clips from OBS or gpu-screen-recorder. | Off |
| **OfflinePlayback** | When you're offline, clips that aren't saved on your PC say so instead of loading forever. | Off |

[Adding Plugins & Themes](https://dave-swagten.github.io/MedalMod/installing/plugins-and-themes/) covers them in more detail.

## 🎨 Themes

<p align="center">
  <img src="assets/themes.png" alt="The Themes page with Catppuccin Mocha turned on" width="100%">
</p>

OLED, Catppuccin, Nord, Dracula, Gruvbox, Tokyo Night and Rosé Pine are built in, each with a choice of accent colours. Click one and it applies right away. You can also add `.css` themes of your own, or edit **QuickCSS** right in Medal's settings.

## 💬 Help

Something not working? Click **Share logs** on MedalMod's Overview page. It makes one file with your personal data taken out; read it through, then post it in #help on [Discord](https://discord.gg/mXCenfP9kk). Nothing is sent by itself.

A Medal update can break a plugin at any time. Please report that on Discord or in [GitHub issues](https://github.com/Dave-Swagten/MedalMod/issues), not to Medal's support.

## 🛠️ Contributing

- **Write a plugin**: it can be a single `.js` file in your plugins folder, with no build step. Start with [Basic Plugin Setup](https://dave-swagten.github.io/MedalMod/plugins/).
- **Publish it** in the [plugin store](https://github.com/Dave-Swagten/MedalMod-Plugins/blob/main/CONTRIBUTING.md), so everyone can install it.
- **Work on MedalMod itself**: [Building from Source](https://dave-swagten.github.io/MedalMod/installing/from-source/) has the setup, the commands and how it all works.

## ⚖️ Legal

- MedalMod is an independent, unofficial project. It is not affiliated with, made, endorsed or supported by
  Medal B.V.
- Medal and Medal.tv are trademarks of Medal B.V. The name is used only to say which app MedalMod works with.
  MedalMod's logo and artwork are its own, not Medal's.
- This repo and its releases contain none of Medal's code, files, artwork or other assets. MedalMod changes the
  Medal app already installed on your PC, in memory as it runs. Medal's own files keep their contents (the patcher only renames `app.asar` so MedalMod's
  loader starts first).
- Using it needs your own Medal account and follows Medal's terms for that account.
- **From Medal?** If something here concerns you, please [open an issue](https://github.com/Dave-Swagten/MedalMod/issues)
  or reach out on [Discord](https://discord.gg/mXCenfP9kk), and it will be looked at and answered.

[GPL-3.0](LICENSE). Medal itself is Medal B.V.'s and is not covered by this license.

<p align="center"><br><img src="assets/logo.svg" width="48" alt="MedalMod"></p>
