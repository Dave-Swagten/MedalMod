import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLinksValidator from "starlight-links-validator";

// Hosted on GitHub Pages as a project site, so every page lives under /MedalMod/ (links in the pages
// include it: [Patches](/MedalMod/plugins/patches/))
const site = "https://dave-swagten.github.io";
const base = "/MedalMod";

export default defineConfig({
    site,
    base,
    integrations: [
        starlight({
            plugins: [starlightLinksValidator()],
            title: "MedalMod Docs",
            logo: { src: "./src/assets/logo.svg" },
            favicon: "/favicon.svg",
            editLink: { baseUrl: "https://github.com/Dave-Swagten/MedalMod/edit/main/docs/" },
            social: [
                { icon: "github", href: "https://github.com/Dave-Swagten/MedalMod", label: "GitHub" },
                { icon: "discord", href: "https://discord.gg/mXCenfP9kk", label: "Discord" },
            ],
            customCss: ["./src/style/custom.css"],
            lastUpdated: true,
            sidebar: [
                { label: "Introduction", link: "/intro" },
                { label: "Installation", items: [{ autogenerate: { directory: "installing" } }] },
                { label: "Linux", items: [{ autogenerate: { directory: "linux" } }] },
                { label: "Plugin & Theme Development", items: [{ autogenerate: { directory: "plugins" } }] },
                { label: "Navigating Medal's Code", items: [{ autogenerate: { directory: "medal-code" } }] },
            ],
        }),
    ],
});
