import { Link } from "react-router-dom";
import firsthandSvg from "@/assets/house7/firsthand-alone.svg?raw";
import secondhandSvg from "@/assets/house7/secondhand.svg?raw";
import artSvg from "@/assets/house7/art.svg?raw";
import debtSvg from "@/assets/house7/debt-alone.svg?raw";
import { CATEGORIES, FIRSTHAND_HANDLE } from "@/lib/categories";
import { useCart } from "@/lib/cart";

// Phones: the four portals on a line of ground at the bottom of the screen,
// within reach of the thumb, once the castle has scrolled away (Julia,
// 26 Dec, the first "3"). The portal you are in is the biggest; the cart's
// shows how many pieces are in it.
//
// The "-alone" drawings are the castle's own portals, without the bit of
// window beside 1st hand and with the letters "ebt" that sit in the scene.
const PORTALS = [
  { label: "1st hand", svg: firsthandSvg, ratio: 108 / 186.5, height: 82, handle: FIRSTHAND_HANDLE },
  { label: "2nd hand", svg: secondhandSvg, ratio: 109.75 / 179.25, height: 80, handle: "2nd-all" },
  { label: "Art", svg: artSvg, ratio: 88.5 / 184.75, height: 84, handle: "artwork" },
];
const DEBT = { svg: debtSvg, ratio: 105.75 / 148.25, height: 78 };
const CURRENT = 1.14; // how much bigger the portal you are in is

// A new portal starts at its wall of sub-categories, with the castle just out
// of sight (so this row stays), not wherever you were in the last list.
const toWall = () => window.scrollTo(0, Math.ceil(window.innerWidth * 0.6));

function Art({ svg, ratio, height }: { svg: string; ratio: number; height: number }) {
  return (
    <span
      className="house-portal-art block shrink-0 transition-[height,width] duration-300 ease-out"
      style={{ width: height * ratio, height }}
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}

export function PhonePortals({ pathname, shown }: { pathname: string; shown: boolean }) {
  const { totalQuantity, openCart } = useCart();
  const handle = pathname.startsWith("/collections/") ? pathname.slice("/collections/".length) : null;
  const category = CATEGORIES.find((c) => c.handle === handle || c.children?.some((child) => child.handle === handle));
  const cell = "h-full flex items-end justify-center flex-1";

  return (
    <nav
      aria-label="Portals"
      aria-hidden={!shown}
      className={`phone-portals fixed inset-x-0 bottom-0 z-[35] bg-white select-none pb-[env(safe-area-inset-bottom)] transition-[transform,visibility] duration-300 ease-out ${
        shown ? "translate-y-0 visible" : "translate-y-full invisible"
      }`}
    >
      <div className="relative h-[116px]">
        {/* The top edge, and the ground the portals stand on. */}
        <svg aria-hidden="true" viewBox="0 0 390 116" preserveAspectRatio="none" fill="none" stroke="#000" strokeLinecap="round" strokeLinejoin="round" className="phone-wall absolute inset-0 w-full h-full">
          <path strokeWidth="0.7" strokeOpacity="0.6" d="M0 0.5H390" />
          <path strokeWidth="1" d="M0 100.5L34 100L71 101L128 99.5L196 100.5L251 99.5L309 101L352 100L390 100.5" />
          <path strokeWidth="0.7" strokeOpacity="0.45" d="M12 108L31 107L52 109M88 106L119 107.5M150 111L171 110L188 112M224 107L243 108M281 110L306 109L322 111M349 106L371 107.5" />
        </svg>
        <div className="absolute inset-x-1.5 top-0 h-[101px] flex">
          {PORTALS.map((p) => {
            const current = category?.handle === p.handle;
            return (
              <Link key={p.handle} to={`/collections/${p.handle}`} aria-label={p.label} onClick={toWall} aria-current={current ? "page" : undefined} className={cell}>
                <Art svg={p.svg} ratio={p.ratio} height={p.height * (current ? CURRENT : 1)} />
              </Link>
            );
          })}
          <button
            type="button"
            onClick={openCart}
            aria-label={totalQuantity > 0 ? `Settle your debt, cart with ${totalQuantity} in it` : "Settle your debt (cart)"}
            className={cell}
          >
            <span className="relative">
              <Art {...DEBT} />
              {totalQuantity > 0 && (
                <span className="absolute -top-2 -right-2 bg-black text-white font-cormorant font-medium text-base leading-tight px-1.5 tabular-nums">
                  {totalQuantity}
                </span>
              )}
            </span>
          </button>
        </div>
      </div>
    </nav>
  );
}
