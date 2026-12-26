import * as React from "react";
import { createPortal } from "react-dom";
import { useCart } from "@/lib/cart";
import {
  findVariant,
  hasOnlyDefaultVariant,
  isOptionValueAvailable,
  isSoldOut,
  type CommerceProduct,
} from "@/lib/commerce";

// One group of size boxes. The boxes keep the page's text size and wrap
// onto more rows when they don't all fit on one.
function SizeRow({ children }: { children: React.ReactNode }) {
  return <div className="flex flex-wrap gap-2">{children}</div>;
}

// Size boxes (one row per product option) + full-width "Add to cart", shared
// by both product pages. Each size is a box; sold-out sizes are struck
// through and can't be picked. The picked box is filled black.
export function AddToCart({
  product,
  onVariantChange,
  barSlot,
}: {
  product: CommerceProduct;
  onVariantChange?: (variantId: string | null) => void;
  // Phones: the element that holds the button (the bar that stays at the
  // bottom of the product panel). Left out: the button sits under the sizes.
  barSlot?: HTMLElement | null;
}) {
  const { addLine, quantityInCart } = useCart();
  const [selected, setSelected] = React.useState<Record<string, string>>({});
  const [error, setError] = React.useState(false);

  // Start fresh when switching to another product.
  React.useEffect(() => {
    setSelected({});
    setError(false);
  }, [product.id]);

  const variant = findVariant(product, selected);

  // Tell the page which colour/size is picked, so it can show that picture.
  React.useEffect(() => {
    onVariantChange?.(variant?.id ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [variant?.id]);
  const soldOut = isSoldOut(product);
  const inCart = variant ? quantityInCart(variant.id) : 0;
  const reachedMax =
    variant?.quantityAvailable != null && inCart >= variant.quantityAvailable;

  const sizesRef = React.useRef<HTMLDivElement>(null);
  function handleAdd() {
    if (!variant) {
      setError(true);
      if (barSlot) sizesRef.current?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (!variant.availableForSale || reachedMax) return;
    setError(false);
    addLine(product, variant);
  }

  let label = "Add to cart";
  if (soldOut) label = "Sold out";
  else if (reachedMax) label = "In your cart";

  const missing = product.options
    .filter((o) => !selected[o.name])
    .map((o) => o.name.toLowerCase());

  const button = (
    <>
      {error && (
        <p className="text-[#d51f26] text-xs">
          Pick a {missing.join(" and ") || "size"} first.
        </p>
      )}

      <button
        type="button"
        onClick={handleAdd}
        disabled={soldOut || reachedMax}
        className="w-full bg-black text-white px-6 py-3 transition-opacity hover:opacity-80 disabled:bg-black/30 disabled:cursor-not-allowed disabled:hover:opacity-100"
      >
        {label}
      </button>
    </>
  );

  return (
    <div ref={sizesRef} className="flex flex-col gap-3 empty:hidden">
      {!hasOnlyDefaultVariant(product) &&
        product.options.map((option) => (
          <SizeRow key={option.name}>
            {option.values.map((value) => {
              const available = isOptionValueAvailable(product, selected, option.name, value);
              const picked = selected[option.name] === value;
              return (
                <button
                  key={value}
                  type="button"
                  disabled={!available || soldOut}
                  aria-pressed={picked}
                  aria-label={available ? value : `${value}, sold out`}
                  onClick={() => {
                    setSelected((s) => ({ ...s, [option.name]: value }));
                    setError(false);
                  }}
                  className={`flex-auto min-w-[3.5em] h-10 px-[0.8em] text-sm whitespace-nowrap border transition-colors ${
                    picked
                      ? "bg-black text-white border-black"
                      : available
                      ? "border-black/30 text-black hover:border-black"
                      : "border-black/15 text-black/40 line-through cursor-not-allowed"
                  }`}
                >
                  {value}
                </button>
              );
            })}
          </SizeRow>
        ))}

      {barSlot === undefined ? button : barSlot && createPortal(button, barSlot)}
    </div>
  );
}
