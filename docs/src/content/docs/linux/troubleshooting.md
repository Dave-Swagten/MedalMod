---
title: Linux Troubleshooting
description: Fix common problems with Medal on Linux, and get help with the rest.
sidebar:
    label: Troubleshooting
    order: 4
---

Restart Medal first. That also installs any update, and a fix may already be out. Quit it from the tray, as closing the window can leave it running.

## Medal doesn't open

Start it from a terminal to see what it says:

```sh
~/.local/bin/medaltv
```

- **`error while loading shared libraries`**: your system is missing a library.

    On Ubuntu and Debian:

    ```sh
    sudo apt install libgtk-3-0t64 libnss3 libasound2t64 libgbm1
    ```

    On Fedora:

    ```sh
    sudo dnf install gtk3 nss alsa-lib mesa-libgbm
    ```

- **`Medal's package is Zstandard-compressed`**: install `zstd` with your package manager.
- **`Can't reach Medal's servers`**: check your internet connection, and that nothing blocks `cdn.medal.tv`.

If `medaltv` alone gives *command not found*, `~/.local/bin` isn't on your `PATH`. The app menu entry works anyway.

## Nothing is recorded

Check these in order:

1. **Is recording on?** Under **Settings > Linux Recording**, **Recording Mode** shouldn't be **Recording off**. **Only while playing** and **Only record the game** need a game that Medal has found.
2. **Is gpu-screen-recorder installed?** On Arch:

    ```sh
    sudo pacman -S --needed gpu-screen-recorder
    ```

    On other distros, get it [from Flathub](https://flathub.org/apps/com.dec05eba.gpu_screen_recorder):

    ```sh
    flatpak install --user flathub com.dec05eba.gpu_screen_recorder
    ```

    Then restart Medal.
3. **Is another recorder running?** Another gpu-screen-recorder can get in the way of Medal's. When Medal finds one, it says so in a **Medal isn't recording** or **Clip not saved** notification. Close it and try again.

## The hotkey does nothing

- **On Hyprland**, [bind it in your config](/MedalMod/linux/recording/#hyprland) first.
- **On KDE Plasma**, check that it has a key under **System Settings > Shortcuts > Medal**.
- **On other Wayland desktops**, Medal needs the GlobalShortcuts portal, which not every desktop has.
- **On X11**, another app may already use the key. Try a different one.

## My game isn't found

[Add it yourself](/MedalMod/linux/recording/#help-medal-find-your-game) with **Add a running program**. It takes a few seconds before a game you start shows up.

## The wrong window is recorded

While the game runs, go to **Settings > Linux Recording** and click **Pick again** under **Game window**.

## Clips are black

Quit Medal from the tray and start it from your app menu, not from another program. If that doesn't help, share your logs.

## MedalMod is missing from Medal's settings

If you installed with `--no-medalmod`, delete `no-medalmod` in `~/.local/share/medaltv-linux`. Then restart Medal.

## Something broke after an update

Medal updates often, and an update can break recording or a plugin. Fixes install themselves the next time Medal starts. Check [the open issues](https://github.com/Dave-Swagten/medaltv-linux/issues) to see if it's known.

## Getting help

Click **Share logs** on **Settings > MedalMod > Overview**. If Medal doesn't open, run:

```sh
~/.local/bin/medaltv --logs
```

It makes one file with your system, the problems it found and what the last two runs said. Names, accounts, addresses and window titles are taken out, but read it through before you share it. Nothing is sent by itself.

Post the file in #help on [Discord](https://discord.gg/mXCenfP9kk), or attach it to a [bug report](https://github.com/Dave-Swagten/medaltv-linux/issues/new/choose).
