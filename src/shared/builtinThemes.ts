// Themes built into MedalMod, so they work without theme files. Each is a palette laid out the same way (Catppuccin's
// layout: text colours, overlays, surfaces and three backgrounds, plus accent colours), which one function turns into
// Medal's colours. Palettes: Catppuccin https://catppuccin.com/palette, Nord https://www.nordtheme.com, Dracula
// https://draculatheme.com, Gruvbox https://github.com/morhetz/gruvbox, Tokyo Night
// https://github.com/folke/tokyonight.nvim, Rosé Pine https://rosepinetheme.com (all MIT).

/** From the text colour down to the darkest background */
const SLOTS = ["text", "subtext1", "subtext0", "overlay2", "overlay1", "overlay0", "surface2", "surface1", "surface0", "base", "mantle", "crust"] as const;
type Slot = typeof SLOTS[number];

/** Which accent colours stand in for Medal's other colours */
interface Roles { secondary: string; tertiary: string; quaternary: string; danger: string; success: string; warning: string; }

export interface BuiltinTheme {
    /** Never ends in .css, so it can't clash with a theme file */
    id: string;
    name: string;
    /** Shorter name, for the theme cards */
    short: string;
    family: string;
    light?: boolean;
    colours: Record<Slot, string>;
    /** Accent colours by name, in the order the accent picker shows them */
    accents: Record<string, string>;
    defaultAccent: string;
    roles: Roles;
    /** Also sets the palette as --<prefix>-<name>, as Catppuccin's own ports do (--ctp-base, --ctp-accent) */
    prefix?: string;
}

const slots = (hex: string) => Object.fromEntries(hex.split(" ").map((h, i) => [SLOTS[i], `#${h}`])) as Record<Slot, string>;

// --- Catppuccin ---

const CTP_ACCENTS = ["rosewater", "flamingo", "pink", "mauve", "red", "maroon", "peach", "yellow", "green", "teal", "sky", "sapphire", "blue", "lavender"];
// each flavour's accents in the order above, then its slots
const CTP = {
    latte: ["Latte", "dc8a78 dd7878 ea76cb 8839ef d20f39 e64553 fe640b df8e1d 40a02b 179299 04a5e5 209fb5 1e66f5 7287fd", "4c4f69 5c5f77 6c6f85 7c7f93 8c8fa1 9ca0b0 acb0be bcc0cc ccd0da eff1f5 e6e9ef dce0e8"],
    frappe: ["Frappé", "f2d5cf eebebe f4b8e4 ca9ee6 e78284 ea999c ef9f76 e5c890 a6d189 81c8be 99d1db 85c1dc 8caaee babbf1", "c6d0f5 b5bfe2 a5adce 949cbb 838ba7 737994 626880 51576d 414559 303446 292c3c 232634"],
    macchiato: ["Macchiato", "f4dbd6 f0c6c6 f5bde6 c6a0f6 ed8796 ee99a0 f5a97f eed49f a6da95 8bd5ca 91d7e3 7dc4e4 8aadf4 b7bdf8", "cad3f5 b8c0e0 a5adcb 939ab7 8087a2 6e738d 5b6078 494d64 363a4f 24273a 1e2030 181926"],
    mocha: ["Mocha", "f5e0dc f2cdcd f5c2e7 cba6f7 f38ba8 eba0ac fab387 f9e2af a6e3a1 94e2d5 89dceb 74c7ec 89b4fa b4befe", "cdd6f4 bac2de a6adc8 9399b2 7f849c 6c7086 585b70 45475a 313244 1e1e2e 181825 11111b"],
} as const;

const catppuccin = (Object.keys(CTP) as (keyof typeof CTP)[]).map((flavour): BuiltinTheme => {
    const [name, accents, colours] = CTP[flavour];
    return {
        id: `catppuccin-${flavour}`,
        name: `Catppuccin ${name}`,
        short: name,
        family: "Catppuccin",
        light: flavour === "latte",
        colours: slots(colours),
        accents: Object.fromEntries(accents.split(" ").map((h, i) => [CTP_ACCENTS[i], `#${h}`])),
        defaultAccent: "mauve",
        roles: { secondary: "peach", tertiary: "blue", quaternary: "lavender", danger: "red", success: "green", warning: "yellow" },
        prefix: "ctp",
    };
});

// --- the others ---

const ROSE_PINE_ROLES: Roles = { secondary: "gold", tertiary: "pine", quaternary: "iris", danger: "love", success: "foam", warning: "gold" };

const others: BuiltinTheme[] = [
    {
        id: "oled", name: "OLED", short: "OLED", family: "MedalMod",
        // pure black, with Medal's own green
        colours: slots("ffffff e5e5e5 b3b3b3 8c8c8c 737373 5c5c5c 333333 262626 171717 0a0a0a 000000 000000"),
        accents: {
            medal: "oklch(90.73% .21 125.71)", white: "#f5f5f5", red: "#f87171", orange: "#fb923c", yellow: "#facc15", green: "#4ade80",
            cyan: "#22d3ee", blue: "#60a5fa", purple: "#a78bfa", pink: "#f472b6",
        },
        defaultAccent: "medal",
        roles: { secondary: "orange", tertiary: "blue", quaternary: "purple", danger: "red", success: "green", warning: "yellow" },
    },
    {
        id: "nord", name: "Nord", short: "Nord", family: "Nord",
        colours: slots("eceff4 e5e9f0 d8dee9 b4bccc 8c96aa 616e88 4c566a 434c5e 3b4252 2e3440 292e39 242933"),
        accents: {
            frost: "#88c0d0", teal: "#8fbcbb", blue: "#81a1c1", deep: "#5e81ac", red: "#bf616a", orange: "#d08770", yellow: "#ebcb8b",
            green: "#a3be8c", purple: "#b48ead",
        },
        defaultAccent: "frost",
        roles: { secondary: "orange", tertiary: "blue", quaternary: "purple", danger: "red", success: "green", warning: "yellow" },
    },
    {
        id: "dracula", name: "Dracula", short: "Dracula", family: "Dracula",
        colours: slots("f8f8f2 e6e6e1 c5c8d6 a4abcc 838cb8 6272a4 535773 44475a 343746 282a36 21222c 191a21"),
        accents: { purple: "#bd93f9", pink: "#ff79c6", cyan: "#8be9fd", green: "#50fa7b", orange: "#ffb86c", red: "#ff5555", yellow: "#f1fa8c" },
        defaultAccent: "purple",
        roles: { secondary: "orange", tertiary: "cyan", quaternary: "pink", danger: "red", success: "green", warning: "yellow" },
    },
    {
        id: "gruvbox", name: "Gruvbox Dark", short: "Gruvbox", family: "Gruvbox",
        colours: slots("ebdbb2 d5c4a1 bdae93 a89984 928374 7c6f64 665c54 504945 3c3836 282828 1d2021 161819"),
        accents: { orange: "#fe8019", yellow: "#fabd2f", green: "#b8bb26", aqua: "#8ec07c", blue: "#83a598", purple: "#d3869b", red: "#fb4934" },
        defaultAccent: "orange",
        roles: { secondary: "yellow", tertiary: "blue", quaternary: "purple", danger: "red", success: "green", warning: "yellow" },
    },
    {
        id: "tokyo-night", name: "Tokyo Night", short: "Tokyo Night", family: "Tokyo Night",
        colours: slots("c0caf5 a9b1d6 9aa5ce 737aa2 626a90 545c7e 414868 3b4261 292e42 1a1b26 16161e 101014"),
        accents: {
            blue: "#7aa2f7", cyan: "#7dcfff", magenta: "#bb9af7", purple: "#9d7cd8", teal: "#1abc9c", green: "#9ece6a", yellow: "#e0af68",
            orange: "#ff9e64", red: "#f7768e",
        },
        defaultAccent: "blue",
        roles: { secondary: "orange", tertiary: "cyan", quaternary: "magenta", danger: "red", success: "green", warning: "yellow" },
    },
    {
        id: "rose-pine", name: "Rosé Pine", short: "Rosé Pine", family: "Rosé Pine",
        colours: slots("e0def4 bdbad6 908caa 7f7b99 6e6a86 5a5672 524f67 403d52 26233a 1f1d2e 191724 12101b"),
        accents: { iris: "#c4a7e7", rose: "#ebbcba", love: "#eb6f92", gold: "#f6c177", foam: "#9ccfd8", pine: "#31748f" },
        defaultAccent: "iris",
        roles: ROSE_PINE_ROLES,
    },
    {
        id: "rose-pine-dawn", name: "Rosé Pine Dawn", short: "Rosé Pine Dawn", family: "Rosé Pine", light: true,
        colours: slots("575279 625e80 6e6a8a 797593 8a859b 9893a5 cecacd dfdad9 f4ede8 fffaf3 faf4ed f2e9e1"),
        accents: { iris: "#907aa9", rose: "#d7827e", love: "#b4637a", gold: "#ea9d34", foam: "#56949f", pine: "#286983" },
        defaultAccent: "iris",
        roles: ROSE_PINE_ROLES,
    },
];

/** Every built-in theme, in the order the Themes page shows them */
export const BUILTIN_THEMES: BuiltinTheme[] = [others[0], ...catppuccin, ...others.slice(1)];
export const builtinTheme = (id: string) => BUILTIN_THEMES.find(t => t.id === id);
export const isBuiltinTheme = (id: string) => !!builtinTheme(id);

const label = (name: string) => name[0].toUpperCase() + name.slice(1);
/** The accents a theme offers, as { value, label } */
export const accentChoices = (theme: BuiltinTheme) => Object.keys(theme.accents).map(a => ({ value: a, label: label(a) }));
/** The accent to use: the chosen one if the theme has it, or else the theme's own */
export const accentOf = (theme: BuiltinTheme, chosen?: string) => chosen && chosen in theme.accents ? chosen : theme.defaultAccent;

// Medal's colour scales run from 50 (towards the text colour) to 950 (towards the background). Each step is the
// colour mixed with one of those two, by how far the step is from the scale's own colour.
const STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
function scale(name: string, colour: string, at: 400 | 500) {
    const from = STEPS.indexOf(at);
    return STEPS.map((step, i) => {
        const distance = i - from;
        if (distance === 0) return `--color-${name}-${step}:${colour}`;
        const towards = distance < 0 ? "var(--theme-text)" : "var(--theme-crust)";
        const keep = Math.max(16, 100 - Math.abs(distance) * (distance < 0 ? 18 : 14));
        return `--color-${name}-${step}:color-mix(in oklab,${colour} ${keep}%,${towards})`;
    }).join(";");
}

/** The CSS of a built-in theme with the chosen accent; empty for an unknown id */
export function builtinThemeCss(id: string, chosenAccent?: string) {
    const theme = builtinTheme(id);
    if (!theme) return "";
    const accent = accentOf(theme, chosenAccent);
    const palette: Record<string, string> = { ...theme.colours, ...theme.accents, accent: theme.accents[accent] };
    const role = (r: keyof Roles) => `var(--theme-${theme.roles[r]})`;
    const vars = [
        // the palette itself, for your own QuickCSS
        ...Object.entries(palette).map(([k, v]) => `--theme-${k}:${v}`),
        ...(theme.prefix ? Object.keys(palette).map(k => `--${theme.prefix}-${k}:var(--theme-${k})`) : []),
        // the app's three background layers: window, cards, things on cards
        "--color-first-layer:var(--theme-mantle)",
        "--color-second-layer:var(--theme-base)",
        "--color-third-layer:var(--theme-surface0)",
        // text and lines
        "--color-foreground-0:var(--theme-text)",
        "--color-foreground-300:var(--theme-subtext1)",
        "--color-foreground-500:var(--theme-subtext0)",
        "--color-foreground-700:var(--theme-overlay1)",
        "--color-foreground-950:var(--theme-base)",
        "--color-foreground-1000:var(--theme-crust)",
        "--color-stroke-0:var(--theme-text)",
        "--color-stroke-500:var(--theme-overlay0)",
        // greys, from the text colour to the darkest background
        "--color-neutral-0:var(--theme-text)",
        "--color-neutral-100:var(--theme-subtext1)",
        "--color-neutral-200:var(--theme-subtext0)",
        "--color-neutral-300:var(--theme-overlay2)",
        "--color-neutral-500:var(--theme-overlay1)",
        "--color-neutral-700:var(--theme-overlay0)",
        "--color-neutral-800:var(--theme-surface2)",
        "--color-neutral-900:var(--theme-surface1)",
        "--color-neutral-950:var(--theme-surface0)",
        "--color-neutral-1000:var(--theme-crust)",
        // Medal's green becomes your accent; its orange, blue and purple become the theme's own
        scale("brand-primary", "var(--theme-accent)", 400),
        scale("brand-secondary", role("secondary"), 400),
        scale("brand-tertiary", role("tertiary"), 400),
        scale("brand-quaternary", role("quaternary"), 400),
        scale("danger", role("danger"), 500),
        scale("success", role("success"), 500),
        scale("warning", role("warning"), 500),
    ];
    return `/* ${theme.name}, built into MedalMod */\n:root{${vars.join(";")}}\n`
        + `::selection{background:color-mix(in oklab,var(--theme-accent) 35%,transparent)}\n`
        // Windows' window buttons are white images, which vanish on a light background
        + (theme.light ? `img[srcset*="titlebar/icons"]{filter:invert(1);opacity:.75}\n` : "");
}
