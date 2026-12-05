import core from "./_core/index.ts";
import settings from "./_settings/index.tsx";
import adBlock from "./adBlock/index.ts";
import arrowSeek from "./arrowSeek/index.ts";
import clipFolderImport from "./clipFolderImport/index.ts";
import noTelemetry from "./noTelemetry/index.ts";
import offlinePlayback from "./offlinePlayback/index.ts";
import bulkDownload from "./bulkDownload/index.tsx";
import themes from "./themes/index.ts";

import type { Plugin } from "../shared/definePlugin.ts";

export default [core, settings, themes, adBlock, noTelemetry, arrowSeek, offlinePlayback, clipFolderImport, bulkDownload] as Plugin[];
