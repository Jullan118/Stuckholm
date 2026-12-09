import { Link, useLocation } from "react-router-dom";
import type { ShopProduct } from "@/lib/shopProducts";
import { isSoldOut } from "@/lib/commerce";
import { SaleLabel, SalePrice } from "@/components/SalePrice";

// Grid of product images: two across on phones, four on wider screens.
// Under each image, on separate lines: name, colour and price. The colour
// comes from the product's "colour:..." tag in Shopify and is left out when
// there is no such tag.
// Sold-out items get a "Sold out" tag centred near the bottom of the image.
//
// The columns sit between the header grid's lines, continued straight down
// the page: every other line of the grid drawing meets the bottom edge at
// these points (percent of the width), so four columns fit exactly between
// them (two on phones, using every fourth line).
// Exactly the strip's long dividers in the header grid (x in grid units,
// out of the grid's width 1880.34), as % of the width.
const GRID_W = 1880.34;
const pct = (x: number) => (x / GRID_W) * 100;
const LINES_WIDE = [20.36, 495.6, 943.55, 1394.4, 1858.95].map(pct);
const LINES_NARROW = [20.36, 943.55, 1858.95].map(pct);

export function ProductGrid({ products }: { products: ShopProduct[] }) {
  // Products open as a panel over this list (see ProductPanel).
  const location = useLocation();
  return (
    <div className="relative w-full">
      {LINES_WIDE.map((x) => (
        <span
          key={x}
          aria-hidden="true"
          className={`grid-continue-line ${LINES_NARROW.includes(x) ? "" : "hidden md:block"}`}
          style={{ left: `${x}%` }}
        />
      ))}
      <div className="products-on-grid">
      {products.map((product) => (
        // Like Acne Studios: the whole cell (grid line to grid line) is one
        // link; the picture sits with a wide white margin inside it, name and
        // price run close to the cell's edges, and on hover the cell gets a
        // thin black frame. The columns differ a little in width (they follow the
// header grid's lines), so the pictures differ in height; the name and price
// sit at the bottom of every cell, so they line up across a row, just above
// its bottom line. A faint line under each cell separates the rows,
        // like the grid lines between the columns.
        <Link
          key={product.id}
          to={product.href}
          state={{ background: location }}
          className="group relative flex flex-col h-full pb-3 sm:pb-4 border-b-[0.75px] border-black/20 outline-none"
        >
          <div className="grid-pic relative aspect-[4/5] overflow-hidden bg-white p-[5%]">
            {product.image ? (
              <img src={product.image} alt={product.title} className="w-full h-full object-contain" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-black/60">Image</div>
            )}
            <SaleLabel text={product.saleLabel} />
            {isSoldOut(product) && (
              <span className="absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap bg-white px-3 py-1.5 text-sm uppercase tracking-wide text-[#8b2c35]">
                Sold out
              </span>
            )}
          </div>
          {/* Name on the left and price on the right, on one line; the price
              in light grey (RGB 204, 204, 204). Colour, if any, under the name. */}
          <span className="block mt-auto px-3 sm:px-4 label-size leading-snug text-black">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0">{product.title}</span>
              <SalePrice product={product} className="shrink-0" priceClassName="text-[rgb(204,204,204)]" />
            </span>
            {product.colour && <span className="block">{product.colour}</span>}
          </span>
          {/* Hover frame, on top of the picture. */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 border border-black opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100"
          />
        </Link>
      ))}
      </div>
    </div>
  );
}
