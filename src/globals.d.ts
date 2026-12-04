// JSX compiles to Medal's own React (MedalMod.React), which ships without types
declare namespace JSX {
    interface IntrinsicElements { [el: string]: any; }
    interface IntrinsicAttributes { key?: string | number; }
}

/** MedalMod's version, e.g. "v0.5.1", or "dev" for a local build (set by scripts/build.mjs) */
declare const MEDALMOD_VERSION: string;
