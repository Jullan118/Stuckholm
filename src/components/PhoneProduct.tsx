import * as React from "react";
import { Link, useLocation, type Location } from "react-router-dom";
import { AddToCart } from "@/components/AddToCart";
import { CartTag } from "@/components/CartTag";
import { ImageLightbox } from "@/components/ImageLightbox";
import { SalePrice } from "@/components/SalePrice";
import { SizeGuide } from "@/components/SizeGuide";
import { sizedImage } from "@/lib/images";
import { CATEGORIES } from "@/lib/categories";
import { useCollectionProducts, type ShopProduct } from "@/lib/shopProducts";

// A product on phones (Julia, 26 Dec, proposal 4): the pictures run edge to
// edge and are swiped, her star crosses show which one you are on, and "Add
// to cart" always stays at the bottom of the screen.

// Close (left) and the cart (right), in place while the panel scrolls.
export function PhoneProductTop({ onClose }: { onClose: () => void }) {
  return (
    <div className="sticky top-0 z-20 h-0 w-full">
      <div className="flex items-start justify-between">
        <button
          type="button"
          onClick={onClose}
          className="min-h-[48px] p-[14px] blackletter-outline footer-date-size leading-none corner-fill is-filled"
        >
          Close
        </button>
        <CartTag />
      </div>
    </div>
  );
}

export function PhoneProduct({ product }: { product: ShopProduct }) {
  const images = product.images;
  const [index, setIndex] = React.useState(0);
  const [lightbox, setLightbox] = React.useState<number | null>(null);
  const [bar, setBar] = React.useState<HTMLDivElement | null>(null);

  // Picking a colour (or size) shows that variant's picture, if it has one.
  function showVariantImage(variantId: string | null) {
    const url = variantId ? product.variantImages[variantId] : undefined;
    const i = url ? images.indexOf(url) : -1;
    if (i >= 0) setIndex(i);
  }

  const meta: [string, string][] = [];
  if (product.isTrash) {
    if (product.vendor) meta.push(["Seller", product.vendor]);
    if (product.brand) meta.push(["Brand", product.brand]);
    if (product.colour) meta.push(["Colour", product.colour]);
    if (product.condition) meta.push(["Condition", product.condition]);
  }

  return (
    <div className="relative flex flex-col min-h-full pt-12">
      {images.length > 0 ? (
        <PhoneGallery images={images} alt={product.title} index={index} onIndex={setIndex} onOpen={setLightbox} />
      ) : (
        <div className="aspect-[4/5] w-full flex items-center justify-center text-black/50">Image</div>
      )}

      <div className="flex flex-col gap-5 px-[14px] pt-3 pb-6 text-left">
        <div className="flex items-start justify-between gap-3 text-xl leading-snug">
          <h1 className="min-w-0">
            <span className="bg-black text-white px-[0.3em] box-decoration-clone">{product.title}</span>
          </h1>
          {product.priceText && (
            <p className="shrink-0 bg-black text-white px-[0.3em]">
              <SalePrice product={product} />
            </p>
          )}
        </div>

        {product.description && (
          <p className="text-black text-[17px] leading-snug whitespace-pre-line">{product.description}</p>
        )}

        <AddToCart product={product} onVariantChange={showVariantImage} barSlot={bar} />
        <SizeGuide guide={product.sizeGuide} />

        {meta.length > 0 && (
          <dl className="text-base grid grid-cols-[auto_1fr] gap-x-6 gap-y-1">
            {meta.map(([label, value]) => (
              <React.Fragment key={label}>
                <dt className="text-black/60">{label}</dt>
                <dd className="text-black">{value}</dd>
              </React.Fragment>
            ))}
          </dl>
        )}

        <MoreFrom current={product.handle} />
      </div>

      <div
        ref={setBar}
        className="sticky bottom-0 z-10 mt-auto flex flex-col gap-2 bg-white border-t-[0.75px] border-black/20 px-[14px] pt-2.5 pb-[max(14px,env(safe-area-inset-bottom))] text-lg"
      />

      {lightbox !== null && (
        <ImageLightbox
          images={images}
          index={lightbox}
          alt={product.title}
          onClose={() => setLightbox(null)}
          onNavigate={(i) => {
            setLightbox(i);
            setIndex(i);
          }}
        />
      )}
    </div>
  );
}

// The pictures side by side in a row that snaps, and a star cross for each.
export function PhoneGallery({
  images,
  alt,
  index,
  onIndex,
  onOpen,
}: {
  images: string[];
  alt: string;
  index: number;
  onIndex: (i: number) => void;
  onOpen: (i: number) => void;
}) {
  const row = React.useRef<HTMLDivElement>(null);
  // The picture the row itself is on, so a swipe is never pulled back.
  const at = React.useRef(0);

  // Chosen some other way (a cross, a colour): move the row there.
  React.useEffect(() => {
    const el = row.current;
    if (!el || at.current === index) return;
    at.current = index;
    el.scrollTo({ left: index * el.clientWidth });
  }, [index]);

  return (
    <div className="w-full">
      <div
        ref={row}
        onScroll={(e) => {
          const el = e.currentTarget;
          const i = Math.round(el.scrollLeft / el.clientWidth);
          if (i !== at.current) {
            at.current = i;
            onIndex(i);
          }
        }}
        className="swipe-row flex overflow-x-auto overflow-y-hidden snap-x snap-mandatory"
      >
        {images.map((src, i) => (
          <button
            key={src + i}
            type="button"
            onClick={() => onOpen(i)}
            aria-label={`View picture ${i + 1} larger`}
            className="shrink-0 w-full h-[min(110vw,58dvh)] snap-start snap-always"
          >
            <img
              src={sizedImage(src, 1000)}
              alt={i === 0 ? alt : ""}
              loading={i < 2 ? "eager" : "lazy"}
              decoding="async"
              className="block w-full h-full object-contain"
            />
          </button>
        ))}
      </div>

      {images.length > 1 && (
        <div className="flex justify-center">
          {images.map((src, i) => {
            const on = i === index;
            return (
              <button
                key={src + i}
                type="button"
                onClick={() => onIndex(i)}
                aria-label={`Show picture ${i + 1} of ${images.length}`}
                aria-current={on ? "true" : undefined}
                className="flex-[0_1_44px] min-w-0 h-11 flex items-center justify-center"
              >
                <svg aria-hidden="true" width="22" height="22" viewBox="0 0 22 22" fill="none" strokeLinecap="round" stroke={on ? "#000" : "#8a8a8a"} strokeWidth={on ? 1.6 : 1}>
                  <path d={on ? "M11 1V21M3.5 9H18.5" : "M11 6V16M7 10H15"} />
                </svg>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const PORTAL_NAMES: Record<string, string> = { "1sthand": "1st hand", "2nd-all": "2nd hand", artwork: "Art" };

// Four other pieces from the portal you came through. They open in the same
// panel, so Close still goes back to the list.
function MoreFrom({ current }: { current: string }) {
  const background = (useLocation().state as { background?: Location } | null)?.background;
  const handle = background?.pathname.match(/^\/collections\/(.+)$/)?.[1];
  const category = CATEGORIES.find((c) => c.handle === handle || c.children?.some((child) => child.handle === handle));
  if (!background || !category) return null;
  return <MoreRow handle={category.handle} name={PORTAL_NAMES[category.handle] ?? category.label} current={current} background={background} />;
}

function MoreRow({ handle, name, current, background }: { handle: string; name: string; current: string; background: Location }) {
  const state = useCollectionProducts(handle);
  if (state.status !== "ready") return null;
  // The ones that come after this piece in the list, round and round.
  const at = state.data.findIndex((p) => p.handle === current);
  const others = [...state.data.slice(at + 1), ...state.data.slice(0, Math.max(at, 0))]
    .filter((p) => p.image && p.variants.some((v) => v.availableForSale))
    .slice(0, 4);
  if (!others.length) return null;
  return (
    <div>
      <p className="text-base leading-tight mb-2">More from {name}</p>
      <div className="grid grid-cols-4 gap-2">
        {others.map((p) => (
          <Link key={p.id} to={p.href} replace state={{ background }} aria-label={`${p.title}, ${p.priceText}`}>
            <img src={sizedImage(p.image, 260)} alt="" loading="lazy" decoding="async" className="block w-full aspect-[4/5] object-contain" />
          </Link>
        ))}
      </div>
    </div>
  );
}
