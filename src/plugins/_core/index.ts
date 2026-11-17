import definePlugin from "../../shared/definePlugin.ts";

export default definePlugin({
    name: "CoreAPI",
    description: "Gives MedalMod access to Medal's React",
    required: true,
    patches: [{
        // the sourcemap comment is the one stable, unique string in this chunk
        find: "renderer-react.production.js.map",
        // the chunk exports a lazy CommonJS getter; calling it returns React
        replacement: { match: /export\{(\i) as (\i)\};/, replace: "$self.setReact($1);$&" },
    }],
    setReact(getReact: () => any) {
        MedalMod.React = getReact();
    },
});
