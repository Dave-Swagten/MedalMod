// Building blocks for MedalMod's settings pages. Medal's CSS only has the Tailwind classes Medal itself uses,
// so anything it lacks (some colours, gradients) is an inline style.
import { getMedal, type SettingsUI } from "../../renderer/medal.ts";
import type { Plugin, PluginOption } from "../../shared/definePlugin.ts";
import type { UpdateState } from "../../shared/ipc.ts";
import { shortPath } from "../../shared/shortPath.ts";

// Medal's own bridge to its main process (exposed by Medal's preload)
declare const MedalIPC: any;

/** Medal's settings components; set before any page renders */
export let UI: SettingsUI;
export const setUI = (ui: SettingsUI) => { UI = ui; };

export const openExternal = (url: string) => MedalIPC.openExternal(url);
export const go = async (path: string) => (await getMedal()).navigate(path);

const updateListeners = new Set<(state: UpdateState) => void>();
let updateSubscribed = false;

/** Calls `cb` whenever the updater's state changes; returns a function that stops it */
export function onUpdateStateChange(cb: (state: UpdateState) => void) {
    if (!updateSubscribed) {
        updateSubscribed = true;
        MedalModNative.onUpdateStateChange(state => { for (const l of updateListeners) l(state); });
    }
    updateListeners.add(cb);
    return () => { updateListeners.delete(cb); };
}

/** Re-renders the component when called, for state kept outside React (MedalMod.settings) */
export function useRerender() {
    const [, bump] = MedalMod.React.useReducer((x: number) => x + 1, 0);
    return bump as () => void;
}

export function PageHeader({ icon, title, description }: { icon: string; title: string; description: string; }) {
    return <UI.Header icon={<UI.Icon shape={icon} size={64} className="text-foreground-500" />} title={title} description={description} />;
}

/** A heading over a group of cards, with how many there are and an optional button on the right */
export function Heading({ title, count, description, action }: { title: string; count?: number; description?: any; action?: any; }) {
    return (
        <div className="flex w-full items-end justify-between gap-4">
            <div className="flex min-w-0 flex-col gap-1">
                <span className="flex items-center gap-2 text-base font-bold text-foreground-0">
                    {title}
                    {count != null && <UI.Badge variant="secondary">{count}</UI.Badge>}
                </span>
                {description && <span className="text-sm text-foreground-500">{description}</span>}
            </div>
            {action}
        </div>
    );
}

/** A heading and what goes under it */
export function Group({ id, children, ...heading }: Parameters<typeof Heading>[0] & { id?: string; children?: any; }) {
    return (
        <div id={id} className="flex w-full flex-col gap-3">
            <Heading {...heading} />
            {children}
        </div>
    );
}

export const grid = (columns: number, extra = "") => ({ className: `grid w-full gap-3 ${extra}`, style: { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` } });

interface CardProps {
    /** Lets Medal's settings search scroll to it */
    id?: string;
    children?: any;
    className?: string;
    style?: Record<string, string | number>;
    /** brand: tinted with Medal's accent, for the things that matter most on a page */
    tone?: "default" | "brand";
    /** Picked, like the theme in use */
    selected?: boolean;
    onClick?(): void;
    title?: string;
}

/** A rounded card; with onClick the whole card is a button */
export function Card({ id, children, className = "", style, tone = "default", selected, onClick, title }: CardProps) {
    const look = tone === "brand"
        ? "border-brand-primary-700 bg-brand-primary-950"
        : `bg-second-layer ${selected ? "border-brand-primary-400" : "border-stroke-0/16"}`;
    const clickable = onClick ? `cursor-pointer transition-colors ${selected ? "" : "hover:border-stroke-0/40"}` : "";
    return (
        <div
            id={id}
            className={`flex min-w-0 flex-col gap-3 rounded-xl border p-4 ${look} ${clickable} ${className}`}
            style={selected ? { boxShadow: "0 0 0 1px var(--color-brand-primary-400)", ...style } : style}
            title={title}
            role={onClick ? "button" : undefined}
            aria-pressed={onClick && selected != null ? selected : undefined}
            tabIndex={onClick ? 0 : undefined}
            onClick={onClick}
            onKeyDown={onClick && ((e: any) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onClick(); } })}
        >
            {children}
        </div>
    );
}

/** A number or word with a label */
export function Stat({ icon, label, value, colour, onClick }: { icon: string; label: string; value: any; colour?: string; onClick?(): void; }) {
    return (
        <Card onClick={onClick} className="gap-1.5">
            <span className="flex items-center gap-2 text-xs font-semibold text-foreground-300">
                <UI.Icon shape={icon} size={16} />
                {label}
            </span>
            <span className="truncate text-2xl font-bold" style={{ color: colour ?? "var(--color-foreground-0)" }}>{value}</span>
        </Card>
    );
}

/** A full-width button with an icon, for grids of actions */
export function Action({ icon, label, onClick }: { icon: string; label: string; onClick(): void; }) {
    return (
        <UI.Btn variant="secondary" size="lg" className="w-full justify-start gap-2" onClick={onClick}>
            <UI.Icon shape={icon} size={18} />
            <span className="truncate">{label}</span>
        </UI.Btn>
    );
}

export function RestartNotice({ text = "Restart Medal to apply your changes." }: { text?: string; }) {
    return (
        <Card tone="brand" className="w-full flex-row items-center justify-between gap-4 py-3">
            <span className="flex items-center gap-3 text-sm font-medium text-foreground-0">
                <span className="text-brand-primary-400"><UI.Icon shape="refresh" size={20} /></span>
                {text}
            </span>
            <UI.Btn variant="brand" size="md" onClick={() => MedalModNative.relaunch()}>Restart Medal</UI.Btn>
        </Card>
    );
}

export const input = "h-9 w-56 rounded-lg border border-stroke-0/16 bg-neutral-0/4 px-3 text-sm text-foreground-0 outline-none focus:border-stroke-0/40";

export interface DropdownOption {
    value: string;
    /** In the list */
    label: string;
    /** On the closed dropdown, when the label alone doesn't say enough, e.g. "Library: Clips" for "Clips" */
    selectedLabel?: string;
}
/** Options under an optional heading */
export interface DropdownGroup { label?: string; options: DropdownOption[]; }

/** Medal's own dropdown, with options in groups under headings */
export function Dropdown({ value, onChange, groups, className = "w-56" }: { value: string; onChange(value: string): void; groups: DropdownGroup[]; className?: string; }) {
    const options = groups.flatMap(g => g.options);
    const items = options.map(o => ({ value: o.value, label: o.selectedLabel ?? o.label }));
    return (
        <UI.Select items={items} value={value} onValueChange={(v: string | null) => { if (v != null && v !== value) onChange(v); }}>
            <UI.SelectTrigger className={className}><UI.SelectValue /></UI.SelectTrigger>
            <UI.SelectContent align="start">
                {groups.map((g, i) => (
                    <UI.SelectGroup key={g.label ?? i}>
                        {i > 0 && <div className="-mx-1 my-1 h-px bg-stroke-0/16" role="separator" />}
                        {g.label && <UI.SelectLabel className="px-2 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-foreground-500">{g.label}</UI.SelectLabel>}
                        {g.options.map(o => <UI.SelectItem key={o.value} value={o.value}>{o.label}</UI.SelectItem>)}
                    </UI.SelectGroup>
                ))}
            </UI.SelectContent>
        </UI.Select>
    );
}

export function SettingRow({ id, title, description, children }: { id: string; title: any; description?: any; children?: any; }) {
    return (
        <UI.Row
            id={id}
            title={<UI.RowTitle>{title}</UI.RowTitle>}
            description={description && <UI.RowDescription>{description}</UI.RowDescription>}
            handler={children && <UI.RowHandler>{children}</UI.RowHandler>}
        />
    );
}

/** The folder an option is set to, with buttons to pick another in the system's dialog and to go back to the default */
function FolderControl({ plugin, name, option, save }: { plugin: Plugin; name: string; option: Extract<PluginOption, { type: "folder"; }>; save(folder: string): void; }) {
    const { useState } = MedalMod.React;
    const [error, setError] = useState("");
    const folder: string = plugin.settings[name];

    const choose = async () => {
        setError("");
        try {
            const picked = await MedalModNative.pickFolder(option.label ?? name, folder);
            if (!picked) return;
            const problem = await option.check?.call(plugin, picked);
            if (problem) setError(problem);
            else save(picked);
        } catch (e) {
            console.error(`[MedalMod] ${plugin.name}: could not set ${name}`, e);
            setError("That didn't work. Try another folder.");
        }
    };

    return (
        <div className="flex w-56 flex-col items-end gap-2">
            <span className="w-full truncate text-right text-sm text-foreground-0" title={folder || undefined}>
                {folder ? shortPath(folder) : option.placeholder ?? "No folder chosen"}
            </span>
            <div className="flex items-center gap-1">
                {folder !== option.default && <UI.Btn variant="ghost" size="sm" onClick={() => { setError(""); save(option.default); }}>Reset</UI.Btn>}
                <UI.Btn variant="secondary" size="sm" onClick={choose}>Choose folder</UI.Btn>
            </div>
            {error && <span role="alert" className="w-full text-right text-xs" style={{ color: "var(--color-danger-400)" }}>{error}</span>}
        </div>
    );
}

/** The control for one plugin option; text and numbers are saved when you leave the field or press Enter */
export function OptionControl({ plugin, name, option, onSaved }: { plugin: Plugin; name: string; option: PluginOption; onSaved(): void; }) {
    const { useState } = MedalMod.React;
    const value = plugin.settings[name];
    const [draft, setDraft] = useState(String(value ?? ""));

    const save = (next: unknown) => {
        if (next === plugin.settings[name]) return;
        plugin.settings[name] = next;
        try {
            (option.onChange as ((v: unknown) => void) | undefined)?.call(plugin, next);
        } catch (e) {
            console.error(`[MedalMod] ${plugin.name}: onChange of ${name} failed`, e);
        }
        onSaved();
    };

    switch (option.type) {
        case "boolean":
            return <UI.Switch checked={!!value} onCheckedChange={(v: boolean) => save(v)} />;
        case "folder":
            return <FolderControl plugin={plugin} name={name} option={option} save={save} />;
        case "select":
            return (
                <Dropdown
                    value={String(value)}
                    onChange={v => save(option.choices.find(c => String(c.value) === v)?.value)}
                    groups={[{ options: option.choices.map(c => ({ value: String(c.value), label: c.label })) }]}
                />
            );
        default: {
            const isNumber = option.type === "number";
            // read the field itself: React may not have applied the last keystroke to `draft` yet
            const commit = (text: string) => {
                if (!isNumber) return save(text);
                const n = Number(text);
                if (text.trim() && Number.isFinite(n)) save(n);
                else setDraft(String(value));
            };
            return (
                <input
                    className={input}
                    type={isNumber ? "number" : "text"}
                    value={draft}
                    placeholder={option.type === "string" ? option.placeholder : undefined}
                    min={isNumber ? (option as any).min : undefined}
                    max={isNumber ? (option as any).max : undefined}
                    step={isNumber ? (option as any).step : undefined}
                    spellCheck={false}
                    onChange={(e: any) => setDraft(e.target.value)}
                    onBlur={(e: any) => commit(e.target.value)}
                    onKeyDown={(e: any) => { if (e.key === "Enter") e.target.blur(); }}
                />
            );
        }
    }
}
