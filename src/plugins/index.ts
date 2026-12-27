import core from "./_core/index.ts";
import settings from "./_settings/index.tsx";
import adBlock from "./adBlock/index.ts";
import arrowSeek from "./arrowSeek/index.ts";
import chatGifs from "./chatGifs/index.ts";
import clipFolderImport from "./clipFolderImport/index.ts";
import noTelemetry from "./noTelemetry/index.ts";
import offlinePlayback from "./offlinePlayback/index.ts";
import bulkDownload from "./bulkDownload/index.tsx";
import linuxPresence from "./linuxPresence/index.ts";
import themes from "./themes/index.ts";

import { availableHere, type Plugin } from "../shared/definePlugin.ts";

// plugins made for another system (e.g. Linux-only ones on Windows) aren't loaded or listed at all
export default ([core, settings, themes, adBlock, noTelemetry, arrowSeek, chatGifs, offlinePlayback, clipFolderImport, bulkDownload, linuxPresence] as Plugin[])
    .filter(p => availableHere(p));
