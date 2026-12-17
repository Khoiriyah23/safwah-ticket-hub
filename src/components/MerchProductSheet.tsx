import { useEffect, useState } from "react";
import { Minus, Plus, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { naira, koboToNaira, type ApiMerchItem } from "@/lib/api";

type Line = { variantLabel?: string; qty: number };

type Props = {
  item: ApiMerchItem;
  // This product's lines already in the cart: one per size/color.
  lines: Line[];
  onClose: () => void;
  // Sets one line's quantity. A quantity of 0 removes the line.
  onSave: (variantLabel: string | undefined, qty: number) => void;
};

// Product detail view: a bottom sheet on phones, a centred dialog on larger
// screens. A buyer can add several sizes/colors of the same product in one go;
// the sheet stays open after each add and lists what is already in the cart.
export function MerchProductSheet({ item, lines, onClose, onSave }: Props) {
  const hasVariants = item.variants.length > 0;
  const images = item.images ?? [];

  // Structured options: when variants carry a color (and maybe a size), show
  // separate pickers. Older products keep the single list.
  const structured = item.variants.some((v) => !!v.color);
  const sizes = structured
    ? [...new Set(item.variants.map((v) => v.size).filter((s): s is string => !!s))]
    : [];
  const colors = structured
    ? [...new Set(item.variants.map((v) => v.color).filter((c): c is string => !!c))]
    : [];
  const swatchFor = (name: string) => item.colors?.find((c) => c.name === name)?.hex;

  const [variant, setVariant] = useState<string | undefined>(undefined);
  const [size, setSize] = useState<string | undefined>(undefined);
  const [color, setColor] = useState<string | undefined>(undefined);
  const [qty, setQty] = useState(1);
  const [activeImage, setActiveImage] = useState(0);

  // Close on Escape and stop the page behind from scrolling while open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const chosen = structured
    ? item.variants.find((v) => v.color === color && (sizes.length === 0 || v.size === size))
    : undefined;
  const selectedLabel = structured ? chosen?.label : variant;
  const selectedVariant = item.variants.find((v) => v.label === selectedLabel);
  const needsChoice = hasVariants && !selectedLabel;

  // Stock for what is selected right now (undefined while nothing is chosen).
  const available = selectedVariant ? selectedVariant.stock : hasVariants ? undefined : item.stock;
  const soldOut = hasVariants ? !!selectedVariant && selectedVariant.stock <= 0 : item.stock <= 0;
  const lowStock = available !== undefined && available > 0 && available <= 5;
  const atMax = available !== undefined && qty >= available;

  // If this exact option is already in the cart, start from its quantity.
  const existingQty = lines.find((l) => l.variantLabel === selectedLabel)?.qty;
  useEffect(() => {
    setQty(existingQty ?? 1);
  }, [selectedLabel, existingQty]);

  const cartCount = lines.reduce((sum, l) => sum + l.qty, 0);

  // A size is pickable only if some in-stock variant has it (with the chosen color, if any).
  const sizeAvailable = (s: string) =>
    item.variants.some((v) => v.size === s && v.stock > 0 && (!color || v.color === color));

  function handleAdd() {
    onSave(selectedLabel, qty);
    if (!hasVariants) {
      onClose();
      return;
    }
    // Reset the pickers so the buyer can add another size or color.
    setVariant(undefined);
    setSize(undefined);
    setColor(undefined);
    setQty(1);
  }

  const buttonText = soldOut
    ? "Sold out"
    : needsChoice
      ? structured
        ? sizes.length > 0 && !size
          ? "Choose a size"
          : "Choose a color"
        : "Choose a size"
      : `${existingQty !== undefined ? "Update cart" : "Add to cart"} · ${naira(koboToNaira(item.price * qty))}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={item.name}
    >
      <div className="absolute inset-0 bg-ink/50" onClick={onClose} aria-hidden="true" />

      <div className="relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-3xl bg-background shadow-2xl sm:max-w-3xl sm:rounded-3xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 rounded-full bg-background/90 p-2 text-ink shadow"
          aria-label="Close"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="overflow-y-auto sm:grid sm:grid-cols-2">
          <div className="bg-muted">
            <div className="aspect-square w-full">
              {images[activeImage] ? (
                <img
                  src={images[activeImage]}
                  alt={item.name}
                  className="h-full w-full object-contain"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-sm text-muted-ink">
                  No image
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="flex gap-2 overflow-x-auto p-3">
                {images.map((src, i) => (
                  <button
                    key={`${src}-${i}`}
                    type="button"
                    onClick={() => setActiveImage(i)}
                    aria-label={`Show image ${i + 1}`}
                    className={`h-14 w-14 shrink-0 overflow-hidden rounded-lg border-2 ${
                      i === activeImage ? "border-brand-purple" : "border-transparent"
                    }`}
                  >
                    <img src={src} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-5 p-5 sm:p-6">
            <div className="pr-8 sm:pr-0">
              <h2 className="font-display text-xl text-ink sm:text-2xl">{item.name}</h2>
              <p className="mt-1 text-lg font-semibold text-ink">
                {naira(koboToNaira(item.price))}
              </p>
            </div>

            {item.description && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-ink">
                {item.description}
              </p>
            )}

            {structured && sizes.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium text-ink">Size</p>
                <div className="flex flex-wrap gap-2">
                  {sizes.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSize(size === s ? undefined : s)}
                      disabled={!sizeAvailable(s) && size !== s}
                      aria-pressed={size === s}
                      className={`h-11 min-w-[3rem] rounded-xl border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through disabled:hover:border-border-warm ${
                        size === s
                          ? "border-brand-purple bg-brand-purple text-white"
                          : "border-border-warm bg-surface text-ink hover:border-brand-purple"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {structured && (
              <div>
                <p className="mb-2 text-sm font-medium text-ink">
                  Color{color ? `: ${color}` : ""}
                </p>
                <div className="flex flex-wrap gap-3">
                  {colors.map((c) => {
                    const available = item.variants.some(
                      (v) =>
                        v.color === c &&
                        (sizes.length === 0 || !size || v.size === size) &&
                        v.stock > 0,
                    );
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setColor(color === c ? undefined : c)}
                        disabled={!available && color !== c}
                        aria-pressed={color === c}
                        aria-label={available ? c : `${c} (sold out)`}
                        title={available ? c : `${c} · sold out`}
                        className={`relative h-10 w-10 rounded-full border-2 p-0.5 transition-colors ${
                          color === c
                            ? "border-brand-purple"
                            : "border-border-warm hover:border-brand-purple"
                        } ${available ? "" : "opacity-40"}`}
                      >
                        <span
                          className="block h-full w-full rounded-full border border-[var(--hairline)]"
                          style={{ backgroundColor: swatchFor(c) ?? "#d1d5db" }}
                        />
                        {!available && (
                          <span className="absolute inset-0 flex items-center justify-center">
                            <span className="h-px w-8 rotate-45 bg-ink/60" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {hasVariants && !structured && (
              <div>
                <p className="mb-2 text-sm font-medium text-ink">Size</p>
                <div className="flex flex-wrap gap-2">
                  {item.variants.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setVariant(variant === v.label ? undefined : v.label)}
                      disabled={v.stock <= 0}
                      aria-pressed={variant === v.label}
                      className={`h-11 min-w-[3rem] rounded-xl border px-4 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 disabled:line-through disabled:hover:border-border-warm ${
                        variant === v.label
                          ? "border-brand-purple bg-brand-purple text-white"
                          : "border-border-warm bg-surface text-ink hover:border-brand-purple"
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {lowStock && <p className="text-sm text-ember">Only {available} left</p>}

            {hasVariants && lines.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-medium text-ink">In your cart</p>
                <ul className="flex flex-col gap-2">
                  {lines.map((l) => {
                    const v = item.variants.find((x) => x.label === l.variantLabel);
                    const hex = v?.color ? swatchFor(v.color) : undefined;
                    const lineMax = v ? v.stock : undefined;
                    return (
                      <li
                        key={l.variantLabel ?? "item"}
                        className="flex items-center gap-2 rounded-xl border border-border-warm bg-surface px-3 py-2"
                      >
                        {hex && (
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-[var(--hairline-strong)]"
                            style={{ backgroundColor: hex }}
                          />
                        )}
                        <span className="min-w-0 flex-1 truncate text-sm text-ink">
                          {l.variantLabel}
                        </span>
                        <div className="flex shrink-0 items-center rounded-md border border-border-warm">
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            disabled={l.qty <= 1}
                            onClick={() => onSave(l.variantLabel, l.qty - 1)}
                            aria-label={`Decrease ${l.variantLabel}`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </Button>
                          <span className="w-6 text-center text-sm font-semibold text-ink">
                            {l.qty}
                          </span>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            disabled={lineMax !== undefined && l.qty >= lineMax}
                            onClick={() => onSave(l.variantLabel, l.qty + 1)}
                            aria-label={`Increase ${l.variantLabel}`}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onSave(l.variantLabel, 0)}
                          className="rounded-md p-1.5 text-muted-ink hover:text-ember"
                          aria-label={`Remove ${l.variantLabel} from cart`}
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            {!hasVariants && existingQty !== undefined && (
              <button
                type="button"
                onClick={() => {
                  onSave(undefined, 0);
                  onClose();
                }}
                className="w-fit text-sm font-medium text-ember underline hover:no-underline"
              >
                Remove from cart
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-border-warm bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3">
            <div className="flex shrink-0 items-center rounded-md border border-border-warm">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-11 w-11"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1}
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-8 text-center text-sm font-semibold text-ink">{qty}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-11 w-11"
                onClick={() => setQty((q) => q + 1)}
                disabled={atMax}
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <Button
              type="button"
              className="h-11 flex-1 text-base"
              disabled={needsChoice || soldOut}
              onClick={handleAdd}
            >
              {buttonText}
            </Button>
          </div>

          {hasVariants && lines.length > 0 && (
            <Button type="button" variant="outline" className="h-11 w-full" onClick={onClose}>
              Done · {cartCount} in cart
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
