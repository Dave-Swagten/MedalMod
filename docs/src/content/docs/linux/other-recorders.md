---
title: Clips from OBS and Other Recorders
description: Add clips from OBS, gpu-screen-recorder's app or another recorder to your Medal library.
sidebar:
    label: Clips from other recorders
    order: 3
---

Medal records by itself on Linux, so you don't need this to clip. If you'd rather use another recorder, MedalMod can add its clips to your Medal library.

1. In Medal, go to **Settings > MedalMod > Plugins** and turn on **ClipFolderImport**.
2. Set your recorder to save its videos in `~/Videos/MedalImport`. Rather keep its own folder? Click the gear on **ClipFolderImport**, then **Choose folder**.
3. In **Settings > Linux Recording**, choose **Recording off**, so you don't record everything twice.

Every new video saved in that folder is added to your library. Videos that were already there are left alone.

:::caution
After importing a video, the plugin **deletes it from the folder**. Medal keeps its own copy in `~/Videos/Medal/Imports`. You can turn the deleting off in the plugin's settings.
:::

It doesn't look in subfolders.

## File them under the right game

Name the file after the game and the time, and the clip goes under that game:

```
Fortnite - 2026-12-03 21-45-04.mp4
```

If Medal doesn't find a game with that name, the clip goes under **Imported**.

## gpu-screen-recorder's own app

Open the app's replay settings, switch to **Advanced view** (the General section only shows there), and set:

| Setting | Value |
|---|---|
| **Directory to save replays** | `~/Videos/MedalImport` |
| **Organize videos into folders** | **No**. Otherwise game replays go in a subfolder, which the plugin doesn't see. |
| **Name the video file after the captured application** | **Yes**, which puts the game in the name |
