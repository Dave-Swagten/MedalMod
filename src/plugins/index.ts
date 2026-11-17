import core from "./_core/index.ts";
import settings from "./_settings/index.tsx";
import examplePatch from "./examplePatch/index.ts";
import themes from "./themes/index.ts";

import type { Plugin } from "../shared/definePlugin.ts";

export default [core, settings, themes, examplePatch] as Plugin[];
