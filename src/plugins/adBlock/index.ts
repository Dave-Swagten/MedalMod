import definePlugin from "../../shared/definePlugin.ts";

// Medal decides whether to show ads from a remote feature flag ("ads-enabled") and an
// "ad unit" React context; every ad itself is a <webview> rendered by one component.
// Turning off the switches removes ads and the space reserved for them; blocking the
// webview is the safety net for placements that skip the switches.
export default definePlugin({
    name: "AdBlock",
    description: "Removes the ads in Medal, along with the space and \"Remove Ads\" buttons around them",
    enabledByDefault: true,
    patches: [
        {
            // app-wide provider that tells ad slots whether to render
            find: "useShouldShowAdUnit must be used within a AdProvider",
            replacement: { match: /\(\{shouldShowAdUnit:\i\}\)/, replace: "({shouldShowAdUnit:!1})" },
        },
        {
            // the root reads the "ads-enabled" flag to feed that provider
            find: '"ads-enabled",!0)',
            replacement: { match: /\i\("ads-enabled",!0\)/, replace: "!1" },
        },
        {
            // useAdsEnabled() hook
            find: 'launchDarklyFlags?.["ads-enabled"]',
            replacement: { match: /\i\.launchDarklyFlags\?\.\["ads-enabled"\]\?\?!0/, replace: "!1" },
        },
        {
            // ad next to the clip after uploading
            find: '["ads-enabled"]!==!1',
            replacement: { match: /\i\?\.\["ads-enabled"\]!==!1/, replace: "!1" },
        },
        {
            // sponsor cards in the library ask the account's "skip ads" capability directly
            find: "skipAds===!1",
            replacement: { match: /\?\.skipAds===!1/, replace: "$&&&!1" },
        },
        {
            // the component that renders every ad <webview>
            find: "ad-webview-preload.js",
            replacement: { match: /\i\?null:(?=\(0,\i\.jsxs\)\(\i\.Fragment,\{children:\[\(0,\i\.jsx\)\("webview")/, replace: "!0?null:" },
        },
    ],
});
