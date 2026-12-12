import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import sceneSvg from "@/assets/house6/scene.svg?raw";
import castleSvg from "@/assets/house6/castle.svg?raw";
import firsthandSvg from "@/assets/house6/firsthand.svg?raw";
import secondhandSvg from "@/assets/house6/secondhand.svg?raw";
import artistSvg from "@/assets/house6/artist.svg?raw";
import uc1Svg from "@/assets/house6/uc1.svg?raw";
import uc2Svg from "@/assets/house6/uc2.svg?raw";
import debtSvg from "@/assets/house6/debt.svg?raw";
import exhibitSvg from "@/assets/house6/exhibit.svg?raw";
import { CATEGORIES, FIRSTHAND_HANDLE } from "@/lib/categories";
import { hasFilter as collectionHasFilter, parseSort, sortOptions, withSort, type SortKey } from "@/lib/sortProducts";
import { useCart } from "@/lib/cart";
import { TowerGlobe } from "@/components/StuckholmGlobe";

// The shop header (every page except home), from Julia's drawing of 9 Dec
// (nytthusoså.svg): the castle with its tall tower, bare trees, hills and a
// town far off, stars in the sky, the castle on its plinth, and a stone wall
// in front. The portals are the menu: 1st hand, 2nd hand and Makers open
// their collection and grow to 1.25x on hover; the two "under construction"
// portals rock on hover; "settle your debt" (with the basket) opens the cart
// and rattles on hover. The crowns on top of the tower go home.
//
// The stone wall's two courses hold the sub-categories of the category you
// are in, one in each stone. The wall's cracks run on down between the
// products (see ProductGrid, which draws the rest of the drawing below the
// wall).
//
// Everything is placed in the drawing's own units (its viewBox), so the
// header scales with the width. The portals were lifted out of the drawing
// as separate pieces (same units), so they can move.

// The drawing: its width, and the header shows it from the top down to the
// wall's bottom edge (HEADER_H).
export const DRAWING_W = 1908.95;
const HEADER_H = 965;
// The page between home and the shop (/castle) shows Julia's drawing of
// 10 Dec instead (mellan-09.svg): the same castle in the same place, with
// more stars and open ground in front, no stone wall. It is taller.
const CASTLE_H = 1150; // the drawing is 1358 tall; the empty bottom is cut off
const CROP_TOP = 0;
// The stone wall: its two courses (rows) and the joints between the stones.
const WALL_ROWS = [862, 906, 956];
const WALL_CELLS = [22, 232, 482, 717, 945, 1188, 1405, 1640, 1866];

type Portal = {
  key: string;
  label: string;
  svg: string;
  x: number;
  y: number;
  w: number;
  h: number;
  handle?: string; // collection it opens
  cart?: boolean; // opens the cart instead
  construction?: boolean; // not a link; rocks on hover
};
// Boxes in drawing units; they match the viewBox of each piece.
const PORTALS: Portal[] = [
  { key: "firsthand", label: "1st hand", svg: firsthandSvg, x: 660, y: 545, w: 113, h: 200, handle: FIRSTHAND_HANDLE },
  { key: "secondhand", label: "2nd hand", svg: secondhandSvg, x: 808, y: 550, w: 106, h: 195, handle: "2nd-all" },
  // "Makers" (Julia's drawing, makersport.svg, updated 12 Dec; replaces "Art work").
  // Its drawn part is scaled to the old portal's drawn height (188) and
  // stands on the same floor and left edge. The box also holds the ground
  // line that runs out to the left. Still opens the artwork collection.
  { key: "makers", label: "Makers", svg: artistSvg, x: 931.63, y: 554.44, w: 119.11, h: 191.96, handle: "artwork" },
  { key: "uc1", label: "Under construction", svg: uc1Svg, x: 1072, y: 535, w: 90, h: 210, construction: true },
  { key: "uc2", label: "Under construction", svg: uc2Svg, x: 1197, y: 535, w: 87, h: 210, construction: true },
  { key: "debt", label: "Settle your debt (cart)", svg: debtSvg, x: 1285, y: 590, w: 101, h: 155, cart: true },
];

// The "Exhibit" sign (Julia's drawing of 10 Dec), out on the grass left of
// the tower, where her sketch puts it; opens the Exhibit page. Drawing
// units, like the portals. Outside the phone crop, so wider screens only.
const EXHIBIT_SIGN = { x: 276, y: 601, w: 115.42, h: 94.13 };

// The crowns on top of the tower: the way home.
const HOME_BOX = { x: 500, y: 30, w: 70, h: 150 };

// The small crown in the top right corner (drawing units): also goes home.
// 10 % bigger than before (170). It sits with the same margin to the top
// and right edges as the footer text has to the page's edge (the footer's
// right padding, 1.1378 % of the width). The crown only fills part of its
// box: its right edge is at about 82 % of the box, its top at about 25 %.
const CROWN_SIZE = 187;
const FOOTER_MARGIN = 0.011378; // of the width
const CROWN_RIGHT_IN_BOX = 0.82;
const CROWN_TOP_IN_BOX = 0.25;
// Nudged a little left and down from there (Julia, 10 Dec): drawing units,
// about 40 px left and 12 px down on a laptop screen.
const CROWN_NUDGE = { left: 52, down: 16 };
// Phones: the crown 30 % bigger and a little further in from the right.
const CROWN_PHONE = { scale: 1.3, left: 70 };
const CROWN_BOX = {
  x: DRAWING_W * (1 - FOOTER_MARGIN) - CROWN_SIZE * CROWN_RIGHT_IN_BOX - CROWN_NUDGE.left,
  y: DRAWING_W * FOOTER_MARGIN - CROWN_SIZE * CROWN_TOP_IN_BOX + CROWN_NUDGE.down,
  size: CROWN_SIZE,
};

// Phones: the part of the drawing that shows, around the whole castle.
// Phones: the stones of the wall that show in the phone cut (MOBILE_CROP),
// the first and last only partly. The sub-categories go in these, two
// courses, in list order (Julia, 10 Dec: "alternativ 2" until she draws a
// wall made for phones). Anything that doesn't fit goes in a row below.
const PHONE_WALL_CELLS = [262, 482, 717, 945, 1188, 1405, 1562];
// Phones: a wider cut (was x 395, w 1035) so the house is smaller with more
// of the trees and sky around it; centred on the castle as before.
const MOBILE_CROP = { x: 262, w: 1300 };

function Svg({ markup, className, style }: { markup: string; className?: string; style?: React.CSSProperties }) {
  return <div className={className} style={style} dangerouslySetInnerHTML={{ __html: markup }} />;
}

const pctX = (v: number) => `${(v / DRAWING_W) * 100}%`;
// The sort menu: reads "Filter", and a native drop-down (laid
// invisibly over the whole cell) opens on click, so it works on every device.
function SortMenu({
  handle,
  sort,
  onChange,
  className = "",
  tabIndex,
  style,
}: {
  handle: string;
  sort: SortKey;
  onChange: (s: SortKey) => void;
  className?: string;
  tabIndex?: number;
  style?: React.CSSProperties;
}) {
  const options = sortOptions();
  return (
    <label style={style} className={`cursor-pointer hover:opacity-60 transition-opacity ${className.includes("absolute") ? "" : "relative"} ${className}`}>
      <span className="pointer-events-none whitespace-nowrap">
        Filter
        <span aria-hidden className="ml-[0.3em] text-[0.7em] align-middle">▾</span>
      </span>
      <select
        aria-label="Sort products"
        tabIndex={tabIndex}
        value={sort}
        onChange={(e) => onChange(e.target.value as SortKey)}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function HouseHeader({ pathname }: { pathname: string }) {
  // On /castle the whole drawing of 10 Dec shows, with no wall.
  const isCastle = pathname === "/castle";
  const headerH = isCastle ? CASTLE_H : HEADER_H;
  // Vertical positions are given in drawing units from the top.
  const pctY = (v: number) => `${((v - CROP_TOP) / headerH) * 100}%`;
  const pctH = (v: number) => `${(v / headerH) * 100}%`;
  const navigate = useNavigate();
  const { totalQuantity, openCart } = useCart();

  // The collection in the URL, and the category it belongs to.
  const routeHandle = pathname.startsWith("/collections/")
    ? pathname.slice("/collections/".length)
    : null;
  const currentCategory = CATEGORIES.find(
    (c) => c.handle === routeHandle || c.children?.some((child) => child.handle === routeHandle)
  );

  // Sub-categories of the category you are in (if it has any).
  const subs = currentCategory?.children ?? [];

  // Sort choice (in the address, ?sort=…). With a product panel open, the
  // list's own address is in state.background.
  const location = useLocation();
  const listSearch =
    (location.state as { background?: { search: string } } | null)?.background?.search ?? location.search;
  const sort = parseSort(listSearch);
  // The filter (sort) menu is only for the 2nd hand collections.
  const hasFilter = !!routeHandle && collectionHasFilter(routeHandle);
  const keepSort = withSort(listSearch, sort);

  // Phones: which sub-category goes in which visible stone. Two courses of
  // PHONE_WALL_CELLS; the first course takes phoneFirstRow names (or as
  // many as fit), the second starts one stone in when the Filter menu takes
  // its first stone.
  const phoneStones = React.useMemo(() => {
    const perRow = PHONE_WALL_CELLS.length - 1;
    const first = Math.min(currentCategory?.phoneFirstRow ?? perRow, perRow);
    const placed: { child: (typeof subs)[number]; row: number; col: number }[] = [];
    const leftover: typeof subs = [];
    subs.forEach((child, i) => {
      if (i < first) placed.push({ child, row: 0, col: i });
      else {
        const col = i - first + (hasFilter ? 1 : 0);
        if (col < perRow) placed.push({ child, row: 1, col });
        else leftover.push(child);
      }
    });
    return { placed, leftover };
  }, [subs, currentCategory, hasFilter]);
  const setSort = (next: SortKey) => {
    if (routeHandle) navigate(`/collections/${routeHandle}${withSort(listSearch, next)}`, { replace: true });
  };

  return (
    <>
    {/* The whole drawing sits 30 px down from the top of the page, for more
        open sky above it (the corner crown stays where it is). */}
    <header className="house-header relative z-20 w-full select-none pt-[30px]">
      {/* On phones the view is cropped in around the castle (MOBILE_CROP), so
          the portals are big enough to see and tap; on wider screens the
          whole drawing shows. */}
      <div
        className="house-crop relative w-full"
        style={
          {
            "--crop-aspect": `${MOBILE_CROP.w} / ${headerH}`,
            "--full-aspect": `${DRAWING_W} / ${headerH}`,
            "--crop-width": `${(DRAWING_W / MOBILE_CROP.w) * 100}%`,
            "--crop-left": `${(-MOBILE_CROP.x / MOBILE_CROP.w) * 100}%`,
          } as React.CSSProperties
        }
      >
      <div className="house-crop-inner relative">
        {/* The drawing (without the portals, which are drawn on top). */}
        <Svg markup={isCastle ? castleSvg : sceneSvg} className="house-svg absolute inset-0 pointer-events-none" />

        {/* The crowns on the tower: home. */}
        <Link
          to="/"
          aria-label="Stuck in Stuckholm, home"
          className="absolute block"
          style={{ left: pctX(HOME_BOX.x), top: pctY(HOME_BOX.y), width: pctX(HOME_BOX.w), height: pctH(HOME_BOX.h) }}
        />

        {/* The small crown, top right: home. */}
        <Link
          to="/"
          aria-label="Stuck in Stuckholm, home"
          className="house-crown absolute block"
          style={
            {
              // Phones show only the middle of the drawing, so there the
              // crown sits in the top right corner of what shows.
              "--crown-left": pctX(CROWN_BOX.x),
              "--crown-left-phone": pctX(
                MOBILE_CROP.x + MOBILE_CROP.w * (1 - FOOTER_MARGIN) - CROWN_SIZE * CROWN_PHONE.scale * CROWN_RIGHT_IN_BOX - CROWN_PHONE.left
              ),
              "--crown-w": pctX(CROWN_BOX.size),
              "--crown-h": pctH(CROWN_BOX.size),
              "--crown-w-phone": pctX(CROWN_BOX.size * CROWN_PHONE.scale),
              "--crown-h-phone": pctH(CROWN_BOX.size * CROWN_PHONE.scale),
              top: `calc(${pctY(CROWN_BOX.y)} - 30px)`,
            } as React.CSSProperties
          }
        >
          <TowerGlobe />
        </Link>

        {/* The Exhibit sign: grows a little on hover, like the portals. */}
        <Link
          to="/exhibit"
          aria-label="Exhibit"
          aria-current={pathname === "/exhibit" ? "page" : undefined}
          className={`house-portal absolute block origin-bottom transition-transform duration-300 ease-out hover:scale-110 focus-visible:scale-110 hover:z-30 outline-none ${pathname === "/exhibit" ? "scale-110 z-30" : ""}`}
          style={{ left: pctX(EXHIBIT_SIGN.x), top: pctY(EXHIBIT_SIGN.y), width: pctX(EXHIBIT_SIGN.w), height: pctH(EXHIBIT_SIGN.h) }}
        >
          <Svg markup={exhibitSvg} className="house-portal-art" />
        </Link>

        {/* The portals. */}
        {PORTALS.map((p, i) => {
          const style: React.CSSProperties = {
            left: pctX(p.x),
            top: pctY(p.y),
            width: pctX(p.w),
            height: pctH(p.h),
          };
          if (p.construction) {
            return (
              <div
                key={p.key}
                aria-hidden="true"
                className="house-construction absolute origin-bottom transition-transform duration-300 ease-out hover:scale-110 hover:z-30"
                style={style}
              >
                <Svg markup={p.svg} className="house-portal-art house-construction-arch absolute inset-0" />
              </div>
            );
          }
          if (p.cart) {
            return (
              <button
                key={p.key}
                type="button"
                aria-label={p.label}
                onClick={openCart}
                className="house-checkout absolute block outline-none"
                style={style}
              >
                <Svg markup={p.svg} className="house-portal-art house-gate absolute inset-0" />
                {totalQuantity > 0 && (
                  <span className="absolute top-[22%] left-1/2 -translate-x-1/2 font-cormorant text-xs sm:text-sm tabular-nums">
                    {totalQuantity}
                  </span>
                )}
              </button>
            );
          }
          // In this portal's category: it stays big.
          const isCurrent = currentCategory?.handle === p.handle;
          return (
            <Link
              key={p.key}
              to={`/collections/${p.handle}`}
              aria-label={p.label}
              aria-current={isCurrent ? "page" : undefined}
              className={`house-portal absolute block origin-bottom transition-transform duration-300 ease-out hover:scale-125 focus-visible:scale-125 hover:z-30 outline-none ${isCurrent ? "scale-125 z-30" : ""} ${isCastle ? "house-portal-invite" : ""}`}
              // On /castle the portals that open take turns to swell a little
              // (see .house-portal-invite), so you see they can be entered.
              style={isCastle ? { ...style, ["--invite-delay" as string]: `${i * 1.5}s` } : style}
            >
              <Svg markup={p.svg} className="house-portal-art" />
            </Link>
          );
        })}

        {/* Phones: the sub-categories in the stones that show (smaller text). */}
        <div className="sm:hidden">
          {phoneStones.placed.map(({ child, row, col }) => {
            const left = PHONE_WALL_CELLS[col];
            const right = PHONE_WALL_CELLS[col + 1];
            const active = routeHandle === child.handle;
            return (
              <Link
                key={child.handle}
                to={`/collections/${child.handle}${keepSort}`}
                aria-current={active ? "page" : undefined}
                className="absolute flex items-center justify-center font-cormorant text-black leading-none whitespace-nowrap text-[10px]"
                style={{ left: pctX(left), width: pctX(right - left), top: pctY(WALL_ROWS[row]), height: pctH(WALL_ROWS[row + 1] - WALL_ROWS[row]) }}
              >
                <span className={active ? "underline underline-offset-2 decoration-1" : ""}>{child.label}</span>
              </Link>
            );
          })}
          {hasFilter && routeHandle && (
            <SortMenu
              handle={routeHandle}
              sort={sort}
              onChange={setSort}
              className="absolute flex items-center justify-center font-cormorant text-black leading-none text-[10px]"
              style={{
                left: pctX(PHONE_WALL_CELLS[0]),
                width: pctX(PHONE_WALL_CELLS[1] - PHONE_WALL_CELLS[0]),
                top: pctY(WALL_ROWS[1]),
                height: pctH(WALL_ROWS[2] - WALL_ROWS[1]),
              }}
            />
          )}
        </div>

        {/* The sub-categories, one in each stone of the wall (wider
            screens; phones get the block above). */}
        <div className="hidden sm:block">
          {subs.map((child, i) => {
            // Fill the first course, then the second; with many names,
            // split them evenly over the two.
            const cellsPerRow = WALL_CELLS.length - 1;
            const perRow = subs.length > cellsPerRow ? cellsPerRow : Math.max(Math.ceil(subs.length / 2), Math.min(subs.length, 5));
            // A sub-category with its own stone goes there; the others fill
            // the wall in order. The first stone of the second course holds
            // the sort menu, so names in that course start one stone further
            // right.
            const row = child.stone ? child.stone[0] : Math.floor(i / perRow);
            const col = child.stone ? child.stone[1] : (i % perRow) + (row === 1 && hasFilter ? 1 : 0);
            if (row > 1 || col >= cellsPerRow) return null;
            const left = WALL_CELLS[col];
            const right = WALL_CELLS[col + 1];
            const active = routeHandle === child.handle;
            return (
              <Link
                key={child.handle}
                to={`/collections/${child.handle}${keepSort}`}
                aria-current={active ? "page" : undefined}
                className="house-sub label-size absolute flex items-center justify-center font-cormorant text-black leading-none hover:opacity-60 transition-opacity"
                style={{
                  left: pctX(left),
                  width: pctX(right - left),
                  top: pctY(WALL_ROWS[row]),
                  height: pctH(WALL_ROWS[row + 1] - WALL_ROWS[row]),
                }}
              >
                <span className={active ? "underline underline-offset-4 decoration-1" : ""}>{child.label}</span>
              </Link>
            );
          })}
          {hasFilter && routeHandle && (
            <SortMenu
              handle={routeHandle}
              sort={sort}
              onChange={setSort}
              className="house-sub label-size absolute flex items-center justify-center font-cormorant text-black leading-none"
              style={{
                left: pctX(WALL_CELLS[0]),
                width: pctX(WALL_CELLS[1] - WALL_CELLS[0]),
                top: pctY(WALL_ROWS[1]),
                height: pctH(WALL_ROWS[2] - WALL_ROWS[1]),
              }}
            />
          )}
        </div>
      </div>
      </div>
    </header>

    {/* Phones: any sub-categories that didn't fit in the stones, in a row below. */}
    {phoneStones.leftover.length > 0 && (
      <nav className="sm:hidden relative z-20 w-full flex flex-wrap justify-start gap-x-3 gap-y-2 px-4 pt-3 pb-4">
        {phoneStones.leftover.map((child) => {
          const active = routeHandle === child.handle;
          return (
            <Link
              key={child.handle}
              to={`/collections/${child.handle}${keepSort}`}
              aria-current={active ? "page" : undefined}
              className={`font-cormorant text-black label-size leading-none whitespace-nowrap ${active ? "underline underline-offset-4" : ""}`}
            >
              {child.label}
            </Link>
          );
        })}
      </nav>
    )}
    </>
  );
}
