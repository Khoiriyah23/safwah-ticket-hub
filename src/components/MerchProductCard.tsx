import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { naira, koboToNaira, type ApiMerchItem } from "@/lib/api";

type Props = {
  item: ApiMerchItem;
  qty: number;
  onOpen: () => void;
  onChangeQty: (delta: number) => void;
};

// One product in the shop grid. Tapping the image or the name opens the
// detail sheet; items without sizes can be added straight from the card.
export function MerchProductCard({ item, qty, onOpen, onChangeQty }: Props) {
  const hasVariants = item.variants.length > 0;

  return (
    <div className="group flex flex-col overflow-hidden rounded-2xl border border-border-warm bg-surface">
      <button
        type="button"
        onClick={onOpen}
        className="relative block aspect-square w-full overflow-hidden bg-muted"
        aria-label={`View details for ${item.name}`}
      >
        {item.images[0] ? (
          <img
            src={item.images[0]}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs text-muted-ink">
            No image
          </div>
        )}
        {qty > 0 && (
          <span className="absolute right-2 top-2 rounded-full bg-brand-purple px-2.5 py-1 text-xs font-medium text-white shadow">
            {qty} in cart
          </span>
        )}
      </button>

      <div className="flex flex-1 flex-col gap-3 p-3 sm:p-4">
        <button type="button" onClick={onOpen} className="text-left">
          <h3 className="line-clamp-2 font-display text-base leading-snug text-ink sm:text-lg">
            {item.name}
          </h3>
          <p className="mt-1 text-sm font-semibold text-ink">{naira(koboToNaira(item.price))}</p>
        </button>

        <div className="mt-auto">
          {hasVariants ? (
            <Button type="button" variant="outline" className="h-10 w-full" onClick={onOpen}>
              {qty > 0 ? "Edit" : "Choose size"}
            </Button>
          ) : qty === 0 ? (
            <Button
              type="button"
              variant="outline"
              className="h-10 w-full"
              onClick={() => onChangeQty(1)}
            >
              Add to cart
            </Button>
          ) : (
            <div className="flex items-center justify-between rounded-md border border-border-warm">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-10 w-10"
                onClick={() => onChangeQty(-1)}
                aria-label="Decrease quantity"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="text-sm font-semibold text-ink">{qty}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-10 w-10"
                onClick={() => onChangeQty(1)}
                aria-label="Increase quantity"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
