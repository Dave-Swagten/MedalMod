// JSX compiles to Medal's own React (MedalMod.React), which ships without types
declare namespace JSX {
    interface IntrinsicElements { [el: string]: any; }
    interface IntrinsicAttributes { key?: string | number; }
}
