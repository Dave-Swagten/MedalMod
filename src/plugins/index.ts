import core from "./_core/index.ts";
import settings from "./_settings/index.tsx";
import clipFolderImport from "./clipFolderImport/index.ts";
import themes from "./themes/index.ts";

import type { Plugin } from "../shared/definePlugin.ts";

export default [core, settings, themes, clipFolderImport] as Plugin[];
