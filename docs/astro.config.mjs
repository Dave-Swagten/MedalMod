import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLinksValidator from "starlight-links-validator";

export default defineConfig({
    integrations: [
        starlight({
            plugins: [starlightLinksValidator()],
            title: "MedalMod Docs",
            logo: { src: "./src/assets/logo.svg" },
            favicon: "/favicon.svg",
            editLink: { baseUrl: "https://github.com/Dave-Swagten/MedalMod/edit/main/docs/" },
            social: [{ icon: "github", href: "https://github.com/Dave-Swagten/MedalMod", label: "GitHub" }],
            customCss: ["./src/style/custom.css"],
            lastUpdated: true,
            sidebar: [
                { label: "Introduction", link: "/intro" },
                { label: "Installation", items: [{ autogenerate: { directory: "installing" } }] },
                { label: "Plugin & Theme Development", items: [{ autogenerate: { directory: "plugins" } }] },
                { label: "Navigating Medal's Code", items: [{ autogenerate: { directory: "medal-code" } }] },
            ],
        }),
    ],
});
