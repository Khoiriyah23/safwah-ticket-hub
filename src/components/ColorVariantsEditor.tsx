import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export type VariantDraft = { label: string; stock: string; size?: string; color?: string };
export type ColorDraft = { name: string; hex: string };

type Option = { id: string; size: string; color: string; hex: string; stock: string };

const DEFAULT_HEX = "#9ca3af";

// Common color names with their shades, so typing "Green" gives a green swatch.
const COLOR_PRESETS: { name: string; hex: string }[] = [
  { name: "Black", hex: "#111827" },
  { name: "White", hex: "#ffffff" },
  { name: "Grey", hex: "#9ca3af" },
  { name: "Red", hex: "#dc2626" },
  { name: "Green", hex: "#16a34a" },
  { name: "Blue", hex: "#2563eb" },
  { name: "Navy", hex: "#1e3a8a" },
  { name: "Yellow", hex: "#facc15" },
  { name: "Orange", hex: "#f97316" },
  { name: "Pink", hex: "#ec4899" },
  { name: "Purple", hex: "#7c3aed" },
  { name: "Brown", hex: "#92400e" },
  { name: "Beige", hex: "#d6c3a3" },
  { name: "Cream", hex: "#fff7e6" },
  { name: "Gold", hex: "#c9a227" },
  { name: "Maroon", hex: "#7f1d1d" },
  { name: "Teal", hex: "#0d9488" },
  { name: "Olive", hex: "#6b7a2a" },
];
const presetHex = (name: string) =>
  COLOR_PRESETS.find((p) => p.name.toLowerCase() === name.trim().toLowerCase())?.hex;
const newId = () => Math.random().toString(36).slice(2, 10);
const labelOf = (size: string, color: string) =>
  [size.trim(), color.trim()].filter(Boolean).join(" / ");

// Rebuild the list from a saved product. Older products only have a plain
// label per variant, which is treated as a size.
function initOptions(colors: ColorDraft[], variants: VariantDraft[]): Option[] {
  return variants.map((v) => {
    const size = v.size ?? (v.color ? "" : v.label);
    const color = v.color ?? "";
    const hex = colors.find((c) => c.name === color)?.hex ?? DEFAULT_HEX;
    return { id: newId(), size, color, hex, stock: v.stock };
  });
}

function toOutput(options: Option[]) {
  const colors: ColorDraft[] = [];
  for (const o of options) {
    const name = o.color.trim();
    if (name && !colors.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      colors.push({ name, hex: o.hex });
    }
  }
  const variants: VariantDraft[] = options.map((o) => ({
    label: labelOf(o.size, o.color),
    size: o.size.trim() || undefined,
    color: o.color.trim() || undefined,
    stock: o.stock,
  }));
  return { colors, variants };
}

interface Props {
  colors: ColorDraft[];
  variants: VariantDraft[];
  onChange: (next: { colors: ColorDraft[]; variants: VariantDraft[] }) => void;
}

// The organizer adds exactly the options they sell, one at a time
// (e.g. M / Black, L / White). Nothing is generated automatically, and only
// what is added shows to buyers.
export function ColorVariantsEditor({ colors, variants, onChange }: Props) {
  const [options, setOptions] = useState<Option[]>(() => initOptions(colors, variants));
  const [size, setSize] = useState("");
  const [color, setColor] = useState("");
  const [hex, setHex] = useState(DEFAULT_HEX);
  const [hexTouched, setHexTouched] = useState(false);
  const [stock, setStock] = useState("");
  const [error, setError] = useState<string | null>(null);

  function commit(next: Option[]) {
    setOptions(next);
    onChange(toOutput(next));
  }

  // If this color name is already in the list, reuse its shade so one color
  // never ends up with two different shades.
  const typedColor = color.trim().toLowerCase();
  const matched = typedColor
    ? options.find((o) => o.color.trim().toLowerCase() === typedColor)
    : undefined;
  // Shade priority: the one already saved for this color name, then one the
  // organizer picked by hand, then the preset for the typed name, then grey.
  const shownHex = matched ? matched.hex : hexTouched ? hex : (presetHex(color) ?? hex);

  function add() {
    const s = size.trim();
    const c = color.trim();
    if (!s && !c) {
      setError("Add a size, a color, or both.");
      return;
    }
    const n = Number(stock);
    if (stock.trim() === "" || Number.isNaN(n) || n < 0) {
      setError("Enter the stock for this option (0 if it's sold out).");
      return;
    }
    const label = labelOf(s, c);
    if (options.some((o) => labelOf(o.size, o.color).toLowerCase() === label.toLowerCase())) {
      setError(`${label} is already added.`);
      return;
    }
    commit([
      ...options,
      {
        id: newId(),
        size: s,
        color: matched ? matched.color : c,
        hex: shownHex,
        stock: String(Math.floor(n)),
      },
    ]);
    setSize("");
    setColor("");
    setHex(DEFAULT_HEX);
    setHexTouched(false);
    setStock("");
    setError(null);
  }

  function onEnter(e: React.KeyboardEvent) {
    if (e.key === "Enter") {
      e.preventDefault();
      add();
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div>
        <Label>Sizes and colors (optional)</Label>
        <p className="mt-0.5 text-xs text-muted-ink">
          Add each option you sell, one at a time, with its stock. Buyers only see what you add.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-2 rounded-xl border border-border-warm bg-surface p-3">
        <div className="w-24">
          <p className="mb-1 text-xs text-muted-ink">Size</p>
          <Input
            placeholder="e.g. M"
            value={size}
            maxLength={20}
            onChange={(e) => setSize(e.target.value)}
            onKeyDown={onEnter}
          />
        </div>

        <div className="min-w-[10rem] flex-1">
          <p className="mb-1 text-xs text-muted-ink">Color</p>
          <div className="flex items-center gap-2">
            <input
              type="color"
              aria-label="Pick color shade"
              title={matched ? "Using the shade already saved for this color" : "Pick the shade"}
              value={shownHex}
              disabled={!!matched}
              onChange={(e) => {
                setHex(e.target.value);
                setHexTouched(true);
              }}
              className="h-10 w-12 shrink-0 cursor-pointer rounded-lg border border-border-warm bg-surface p-1 disabled:cursor-not-allowed disabled:opacity-60"
            />
            <Input
              placeholder="e.g. Black"
              value={color}
              maxLength={30}
              onChange={(e) => setColor(e.target.value)}
              onKeyDown={onEnter}
            />
          </div>
        </div>

        <div className="w-24">
          <p className="mb-1 text-xs text-muted-ink">Stock</p>
          <Input
            type="number"
            min={0}
            placeholder="0"
            value={stock}
            onChange={(e) => setStock(e.target.value)}
            onKeyDown={onEnter}
          />
        </div>

        <Button type="button" onClick={add} className="gap-1">
          <Plus className="h-4 w-4" /> Add
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-xs text-muted-ink">Quick colors:</span>
        {COLOR_PRESETS.map((p) => (
          <button
            key={p.name}
            type="button"
            title={p.name}
            onClick={() => {
              setColor(p.name);
              setHexTouched(false);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-border-warm bg-surface py-0.5 pl-1.5 pr-2.5 text-xs text-ink transition-colors hover:border-brand-purple"
          >
            <span
              className="h-3.5 w-3.5 rounded-full border border-[var(--hairline-strong)]"
              style={{ backgroundColor: p.hex }}
            />
            {p.name}
          </button>
        ))}
      </div>

      {error && <p className="text-xs text-ember">{error}</p>}

      {options.length > 0 && (
        <div className="flex flex-col gap-2">
          {options.map((o) => (
            <div
              key={o.id}
              className="flex items-center gap-3 rounded-xl border border-border-warm bg-surface px-3 py-2"
            >
              {o.color.trim() && (
                <span
                  className="relative h-5 w-5 shrink-0 overflow-hidden rounded-full border border-[var(--hairline-strong)]"
                  style={{ backgroundColor: o.hex }}
                  title="Tap to change this color's shade"
                >
                  <input
                    type="color"
                    aria-label={`Shade for ${o.color}`}
                    value={o.hex}
                    onChange={(e) =>
                      commit(
                        options.map((x) =>
                          x.color.trim().toLowerCase() === o.color.trim().toLowerCase()
                            ? { ...x, hex: e.target.value }
                            : x,
                        ),
                      )
                    }
                    className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                  />
                </span>
              )}
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                {labelOf(o.size, o.color)}
              </span>
              <Input
                type="number"
                min={0}
                aria-label={`Stock for ${labelOf(o.size, o.color)}`}
                className="w-24"
                value={o.stock}
                onChange={(e) =>
                  commit(options.map((x) => (x.id === o.id ? { ...x, stock: e.target.value } : x)))
                }
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remove ${labelOf(o.size, o.color)}`}
                onClick={() => commit(options.filter((x) => x.id !== o.id))}
              >
                <Trash2 className="h-4 w-4 text-ember" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
