import definePlugin from "../../shared/definePlugin.ts";

export default definePlugin({
    name: "ExamplePatch",
    description: "Example regex patch: replaces the subtitle of Settings > Advanced",
    patches: [{
        // `id:` keeps this from matching the translation chunks, which hold the same key
        find: 'id:"manage-advanced-settings-header-description"',
        // swap the whole translated <FormattedMessage> for our own text
        replacement: {
            match: /\(0,\i\.jsx\)\(\i,\{id:"manage-advanced-settings-header-description",defaultMessage:\[.+?\]\}\)/,
            replace: "$self.subtitle()",
        },
    }],
    subtitle() {
        return "Patched by MedalMod. Here be even more dragons!";
    },
});
