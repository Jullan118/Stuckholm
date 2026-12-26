import { Link, useLocation } from "react-router-dom";
import type { ShopProduct } from "@/lib/shopProducts";
import { isSoldOut } from "@/lib/commerce";
import { SaleLabel, SalePrice } from "@/components/SalePrice";
import { DRAWING_W } from "@/components/HouseHeader";
import { imageSrcSet, sizedImage } from "@/lib/images";
import cracksSvg from "@/assets/house6/cracks.svg?raw";

// Grid of product images: two across on phones, four on wider screens.
// Under each image, on separate lines: name, colour and price. The colour
// comes from the product's "colour:..." tag in Shopify and is left out when
// there is no such tag.
// Sold-out items get a "Sold out" tag centred near the bottom of the image.
//
// The columns sit between the cracks of the stone wall in the header drawing
// (Julia's drawing of 9 Dec), which run on down the page. The drawing's own
// cracks are drawn first (wider screens; DRAWING_LOWER is the part of the
// drawing below the wall), and a straight line carries each one on from
// where it ends. Phones get two columns and plain lines only.
// x of each crack at its lower end, and where it ends (drawing units).
const W = DRAWING_W;
const WALL_BOTTOM = 965; // where the header stops
const CRACKS = [
  { x: 23, end: 1129 },
  { x: 483, end: 1240 },
  { x: 945, end: 1241 },
  { x: 1405, end: 1241 },
  { x: 1866, end: 1081 },
];
const pct = (x: number) => (x / W) * 100;
const NARROW = [23, 945, 1866];
// How far down the page (as vw, since the drawing scales with the width)
// each straight line starts on wider screens.
const startVw = (end: number) => ((end - WALL_BOTTOM) / W) * 100;

export function ProductGrid({ products }: { products: ShopProduct[] }) {
  // Products open as a panel over this list (see ProductPanel).
  const location = useLocation();
  return (
    <div className="relative w-full">
      {/* The wall's cracks, as drawn, under the header (wider screens). */}
      <div
        aria-hidden="true"
        className="grid-cracks hidden md:block absolute left-0 top-0 w-full pointer-events-none"
        dangerouslySetInnerHTML={{ __html: cracksSvg }}
      />
      {CRACKS.map((c) => (
        <span
          key={c.x}
          aria-hidden="true"
          className={`grid-continue-line ${NARROW.includes(c.x) ? "" : "hidden md:block"}`}
          style={{ left: `${pct(c.x)}%`, ["--line-start" as string]: `${startVw(c.end)}vw` }}
        />
      ))}
      <div className="products-on-grid">
      {products.map((product, i) => (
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
              <img
                src={sizedImage(product.image, 800)}
                srcSet={imageSrcSet(product.image)}
                sizes="(max-width: 767px) 45vw, 22vw"
                alt={product.title}
                loading={i < 4 ? "eager" : "lazy"}
                decoding="async"
                className="w-full h-full object-contain"
              />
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
              in light grey (RGB 204, 204, 204), darker on phones. Colour, if any, under the name. */}
          <span className="block mt-auto px-3 sm:px-4 label-size leading-snug text-black">
            <span className="flex items-baseline justify-between gap-3">
              <span className="min-w-0">{product.title}</span>
              <SalePrice product={product} className="shrink-0" priceClassName="text-[#757575] sm:text-[rgb(204,204,204)]" />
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
