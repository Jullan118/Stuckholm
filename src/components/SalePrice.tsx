import type { ShopProduct } from "@/lib/shopProducts";

// The price of a product. When it is on sale (a compare-at price is set in
// Shopify), the old price is shown in light grey struck through with a red
// line, and the sale price in red on the line under it.
export function SalePrice({
  product,
  className = "",
  priceClassName = "",
}: {
  product: Pick<ShopProduct, "priceText" | "compareAtText">;
  className?: string;
  priceClassName?: string; // look of the price when NOT on sale
}) {
  if (!product.priceText) return null;
  if (!product.compareAtText) {
    return <span className={`whitespace-nowrap ${className} ${priceClassName}`}>{product.priceText}</span>;
  }
  return (
    <span className={`inline-flex flex-col items-end leading-tight whitespace-nowrap ${className}`}>
      <s
        className="text-[rgb(204,204,204)] decoration-[#e3000f] decoration-[1.5px] [text-decoration-skip-ink:none]"
        aria-label={`Was ${product.compareAtText}`}
      >
        {product.compareAtText}
      </s>
      <span className="text-[#e3000f]" aria-label={`Now ${product.priceText}`}>
        {product.priceText}
      </span>
    </span>
  );
}

// Black label with white text, top left on the product picture.
export function SaleLabel({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <span className="absolute top-3 left-3 sm:top-4 sm:left-4 z-[5] bg-black text-white px-1.5 py-0.5 sm:px-2 sm:py-0.5 text-[clamp(11px,0.95vw,17px)] leading-tight whitespace-nowrap">
      {text}
    </span>
  );
}
