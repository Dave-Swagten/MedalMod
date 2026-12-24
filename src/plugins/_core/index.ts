import definePlugin from "../../shared/definePlugin.ts";

export default definePlugin({
    name: "CoreAPI",
    description: "Gives MedalMod access to Medal's React",
    required: true,
    patches: [{
        // React's own code, whichever file Medal bundles it in (its own chunk until Medal 2651, renderer.min.js since)
        find: ".__COMPILER_RUNTIME={",
        // React fills in its exports object right here; hand us that object
        replacement: { match: /(\i)\.__COMPILER_RUNTIME=\{/, replace: "$self.setReact($1),$&" },
    }],
    setReact(react: any) {
        MedalMod.React = react;
    },
});
