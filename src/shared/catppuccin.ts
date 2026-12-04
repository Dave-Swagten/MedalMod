// Catppuccin for Medal, built in so it works without theme files. Colours: https://catppuccin.com/palette (MIT).

const ACCENTS = ["rosewater", "flamingo", "pink", "mauve", "red", "maroon", "peach", "yellow", "green", "teal", "sky", "sapphire", "blue", "lavender"] as const;
const BASES = ["text", "subtext1", "subtext0", "overlay2", "overlay1", "overlay0", "surface2", "surface1", "surface0", "base", "mantle", "crust"] as const;
type Colour = typeof ACCENTS[number] | typeof BASES[number];
export type Accent = typeof ACCENTS[number];

// each flavour in the order of ACCENTS, then BASES
const FLAVOURS = {
    latte: { name: "Latte", hex: "dc8a78 dd7878 ea76cb 8839ef d20f39 e64553 fe640b df8e1d 40a02b 179299 04a5e5 209fb5 1e66f5 7287fd 4c4f69 5c5f77 6c6f85 7c7f93 8c8fa1 9ca0b0 acb0be bcc0cc ccd0da eff1f5 e6e9ef dce0e8" },
    frappe: { name: "Frappé", hex: "f2d5cf eebebe f4b8e4 ca9ee6 e78284 ea999c ef9f76 e5c890 a6d189 81c8be 99d1db 85c1dc 8caaee babbf1 c6d0f5 b5bfe2 a5adce 949cbb 838ba7 737994 626880 51576d 414559 303446 292c3c 232634" },
    macchiato: { name: "Macchiato", hex: "f4dbd6 f0c6c6 f5bde6 c6a0f6 ed8796 ee99a0 f5a97f eed49f a6da95 8bd5ca 91d7e3 7dc4e4 8aadf4 b7bdf8 cad3f5 b8c0e0 a5adcb 939ab7 8087a2 6e738d 5b6078 494d64 363a4f 24273a 1e2030 181926" },
    mocha: { name: "Mocha", hex: "f5e0dc f2cdcd f5c2e7 cba6f7 f38ba8 eba0ac fab387 f9e2af a6e3a1 94e2d5 89dceb 74c7ec 89b4fa b4befe cdd6f4 bac2de a6adc8 9399b2 7f849c 6c7086 585b70 45475a 313244 1e1e2e 181825 11111b" },
} as const;
export type Flavour = keyof typeof FLAVOURS;

export const ACCENT_CHOICES = ACCENTS.map(a => ({ value: a, label: a[0].toUpperCase() + a.slice(1) }));
export const DEFAULT_ACCENT: Accent = "mauve";

/** Built-in theme ids, as listed with the theme files; files always end in .css, these never do */
export const BUILTIN_THEMES = (Object.keys(FLAVOURS) as Flavour[]).map(f => ({ id: `catppuccin-${f}`, flavour: f, name: `Catppuccin ${FLAVOURS[f].name}`, short: FLAVOURS[f].name }));
export const isBuiltinTheme = (id: string) => BUILTIN_THEMES.some(t => t.id === id);

/** A flavour's colours as #rrggbb, e.g. palette("mocha").base */
export function palette(flavour: Flavour): Record<Colour, string> {
    const hex = FLAVOURS[flavour].hex.split(" ");
    return Object.fromEntries([...ACCENTS, ...BASES].map((c, i) => [c, `#${hex[i]}`])) as Record<Colour, string>;
}

// Medal's colour scales run from 50 (towards the text colour) to 950 (towards the background). Each step is the
// colour mixed with one of those two, by how far the step is from the scale's own colour.
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
function scale(name: string, colour: string, at: 400 | 500) {
    const from = STEPS.indexOf(at);
    return STEPS.map((step, i) => {
        const distance = i - from;
        if (distance === 0) return `--color-${name}-${step}:${colour}`;
        const towards = distance < 0 ? "var(--ctp-text)" : "var(--ctp-crust)";
        const keep = Math.max(16, 100 - Math.abs(distance) * (distance < 0 ? 18 : 14));
        return `--color-${name}-${step}:color-mix(in oklab,${colour} ${keep}%,${towards})`;
    }).join(";");
}

export function catppuccinCss(id: string, accent: string = DEFAULT_ACCENT) {
    const flavour = id.replace(/^catppuccin-/, "") as Flavour;
    if (!FLAVOURS[flavour]) return "";
    const c = palette(flavour);
    const pick = ACCENTS.includes(accent as Accent) ? accent as Accent : DEFAULT_ACCENT;
    const vars = [
        // the palette itself, for your own QuickCSS
        ...Object.entries(c).map(([k, v]) => `--ctp-${k}:${v}`),
        `--ctp-accent:${c[pick]}`,
        // the app's three background layers: window, cards, things on cards
        "--color-first-layer:var(--ctp-mantle)",
        "--color-second-layer:var(--ctp-base)",
        "--color-third-layer:var(--ctp-surface0)",
        // text and lines
        "--color-foreground-0:var(--ctp-text)",
        "--color-foreground-300:var(--ctp-subtext1)",
        "--color-foreground-500:var(--ctp-subtext0)",
        "--color-foreground-700:var(--ctp-overlay1)",
        "--color-foreground-950:var(--ctp-base)",
        "--color-foreground-1000:var(--ctp-crust)",
        "--color-stroke-0:var(--ctp-text)",
        "--color-stroke-500:var(--ctp-overlay0)",
        // greys, from the text colour to the darkest background
        "--color-neutral-0:var(--ctp-text)",
        "--color-neutral-100:var(--ctp-subtext1)",
        "--color-neutral-200:var(--ctp-subtext0)",
        "--color-neutral-300:var(--ctp-overlay2)",
        "--color-neutral-500:var(--ctp-overlay1)",
        "--color-neutral-700:var(--ctp-overlay0)",
        "--color-neutral-800:var(--ctp-surface2)",
        "--color-neutral-900:var(--ctp-surface1)",
        "--color-neutral-950:var(--ctp-surface0)",
        "--color-neutral-1000:var(--ctp-crust)",
        // Medal's lime becomes your accent; its orange, blue and purple become peach, blue and lavender
        scale("brand-primary", "var(--ctp-accent)", 400),
        scale("brand-secondary", "var(--ctp-peach)", 400),
        scale("brand-tertiary", "var(--ctp-blue)", 400),
        scale("brand-quaternary", "var(--ctp-lavender)", 400),
        scale("danger", "var(--ctp-red)", 500),
        scale("success", "var(--ctp-green)", 500),
        scale("warning", "var(--ctp-yellow)", 500),
    ];
    return `/* ${BUILTIN_THEMES.find(t => t.id === id)!.name}, built into MedalMod */\n:root{${vars.join(";")}}\n`
        + `::selection{background:color-mix(in oklab,var(--ctp-accent) 35%,transparent)}\n`
        // Windows' window buttons are white images, which vanish on Latte's light background
        + (flavour === "latte" ? `img[srcset*="titlebar/icons"]{filter:invert(1);opacity:.75}\n` : "");
}
