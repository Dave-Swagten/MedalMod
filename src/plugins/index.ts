import core from "./_core/index.ts";
import settings from "./_settings/index.tsx";
import adBlock from "./adBlock/index.ts";
import examplePatch from "./examplePatch/index.ts";
import themes from "./themes/index.ts";

import type { Plugin } from "../shared/definePlugin.ts";

export default [core, settings, themes, adBlock, examplePatch] as Plugin[];
