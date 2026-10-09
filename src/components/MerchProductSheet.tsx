import { useEffect, useState } from "react";
import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { naira, koboToNaira, type ApiMerchItem } from "@/lib/api";

type Props = {
  item: ApiMerchItem;
  current?: { variantLabel?: string; qty: number };
  onClose: () => void;
  onSave: (variantLabel: string | undefined, qty: number) => void;
};

// Product detail view: a bottom sheet on phones, a centred dialog on larger
// screens. Shows the full image(s), description, size picker and quantity.
export function MerchProductSheet({ item, current, onClose, onSave }: Props) {
  const hasVariants = item.variants.length > 0;
  const images = item.images ?? [];

  const [variant, setVariant] = useState<string | undefined>(current?.variantLabel);
  const [qty, setQty] = useState(current && current.qty > 0 ? current.qty : 1);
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

  const needsSize = hasVariants && !variant;
  const inCart = !!current && current.qty > 0;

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
              <p className="mt-1 text-lg font-semibold text-ink">{naira(koboToNaira(item.price))}</p>
            </div>

            {item.description && (
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-ink">
                {item.description}
              </p>
            )}

            {hasVariants && (
              <div>
                <p className="mb-2 text-sm font-medium text-ink">Size</p>
                <div className="flex flex-wrap gap-2">
                  {item.variants.map((v) => (
                    <button
                      key={v.label}
                      type="button"
                      onClick={() => setVariant(v.label)}
                      aria-pressed={variant === v.label}
                      className={`h-11 min-w-[3rem] rounded-xl border px-4 text-sm font-medium transition-colors ${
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

            {inCart && (
              <button
                type="button"
                onClick={() => onSave(variant, 0)}
                className="w-fit text-sm font-medium text-ember underline hover:no-underline"
              >
                Remove from cart
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 border-t border-border-warm bg-background p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
              aria-label="Increase quantity"
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>

          <Button
            type="button"
            className="h-11 flex-1 text-base"
            disabled={needsSize}
            onClick={() => onSave(variant, qty)}
          >
            {needsSize
              ? "Choose a size"
              : `${inCart ? "Update cart" : "Add to cart"} · ${naira(koboToNaira(item.price * qty))}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
