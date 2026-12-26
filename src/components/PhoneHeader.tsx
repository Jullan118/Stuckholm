import * as React from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import sceneSvg from "@/assets/house7/scene-phone.svg?raw";
import skyMaskUrl from "@/assets/house7/sky-mask-phone.png?inline";
import firsthandSvg from "@/assets/house7/firsthand.svg?raw";
import secondhandSvg from "@/assets/house7/secondhand.svg?raw";
import artSvg from "@/assets/house7/art.svg?raw";
import debtSvg from "@/assets/house7/debt.svg?raw";
import { CATEGORIES, FIRSTHAND_HANDLE, type SubCategory } from "@/lib/categories";
import { hasFilter as collectionHasFilter, parseSort, withSort, type SortKey } from "@/lib/sortProducts";
import { useCart } from "@/lib/cart";
import { UfoSky } from "@/components/UfoCrown";
import { SortMenu } from "@/components/HouseHeader";

// The shop header on phones (Julia, 26 Dec, "1c"): the castle zoomed in, so
// the portals are big enough to read and tap. The two "under construction"
// portals and the Exhibit sign are left out, and the castle is shortened
// where those two stood. Under it the stone wall, with a stone of thumb size
// for every sub-category.
//
// scene-phone.svg and sky-mask-phone.png are cut from the full drawing
// (scene.svg): x 545–1056, then x 1242 onwards moved 186 left and 4.8 up.
// Boxes below are in the drawing's units, after that move.
const VIEW = { x: 545, y: 356, w: 680, h: 408 };

type Portal = { key: string; label: string; svg: string; x: number; y: number; w: number; h: number; handle?: string };
const PORTALS: Portal[] = [
  { key: "firsthand", label: "1st hand", svg: firsthandSvg, x: 659, y: 558.25, w: 108, h: 186.5, handle: FIRSTHAND_HANDLE },
  { key: "secondhand", label: "2nd hand", svg: secondhandSvg, x: 808.25, y: 565.25, w: 109.75, h: 179.25, handle: "2nd-all" },
  { key: "art", label: "Art", svg: artSvg, x: 958.5, y: 560, w: 88.5, h: 184.75, handle: "artwork" },
  { key: "debt", label: "Settle your debt (cart)", svg: debtSvg, x: 1106.5, y: 591.7, w: 105.75, h: 148.25 },
];

const boxOf = (p: Portal): React.CSSProperties => ({
  left: `${((p.x - VIEW.x) / VIEW.w) * 100}%`,
  top: `${((p.y - VIEW.y) / VIEW.h) * 100}%`,
  width: `${(p.w / VIEW.w) * 100}%`,
  height: `${(p.h / VIEW.h) * 100}%`,
});

export function PhoneHeader({ pathname }: { pathname: string }) {
  const { totalQuantity, openCart } = useCart();
  const navigate = useNavigate();
  const location = useLocation();

  const routeHandle = pathname.startsWith("/collections/") ? pathname.slice("/collections/".length) : null;
  const category = CATEGORIES.find(
    (c) => c.handle === routeHandle || c.children?.some((child) => child.handle === routeHandle)
  );

  // The sort choice, as in the wide header (HouseHeader).
  const listSearch =
    (location.state as { background?: { search: string } } | null)?.background?.search ?? location.search;
  const sort = parseSort(listSearch);
  const setSort = (next: SortKey) => {
    if (routeHandle) navigate(`/collections/${routeHandle}${withSort(listSearch, next)}`, { replace: true });
  };

  return (
    <header className="house-header house-phone relative z-20 w-full select-none">
      <div className="relative w-full overflow-hidden" style={{ aspectRatio: `${VIEW.w} / ${VIEW.h}` }}>
        <div className="house-svg absolute inset-0 pointer-events-none" dangerouslySetInnerHTML={{ __html: sceneSvg }} />
        <UfoSky maskUrl={skyMaskUrl} lowest={0.46} highest={0.24} />

        {/* Above the flying crown, so a tap on a portal never hits the crown. */}
        {PORTALS.map((p) => {
          const art = <div className="house-portal-art" dangerouslySetInnerHTML={{ __html: p.svg }} />;
          if (!p.handle) {
            return (
              <button
                key={p.key}
                type="button"
                aria-label={p.label}
                onClick={openCart}
                className="house-checkout absolute z-40 block outline-none"
                style={boxOf(p)}
              >
                <div className="house-gate absolute inset-0">{art}</div>
                {totalQuantity > 0 && (
                  <span className="absolute -top-2 -right-1 bg-black text-white font-cormorant font-medium text-[15px] leading-tight px-1.5 tabular-nums">
                    {totalQuantity}
                  </span>
                )}
              </button>
            );
          }
          const current = category?.handle === p.handle;
          return (
            <Link
              key={p.key}
              to={`/collections/${p.handle}`}
              aria-label={p.label}
              aria-current={current ? "page" : undefined}
              className={`absolute z-40 block origin-bottom transition-transform duration-300 ease-out outline-none focus-visible:scale-[1.15] ${current ? "scale-[1.15]" : ""}`}
              style={boxOf(p)}
            >
              {art}
            </Link>
          );
        })}
      </div>

      <PhoneWall
        subs={category?.children ?? []}
        activeHandle={routeHandle}
        search={withSort(listSearch, sort)}
        filter={
          routeHandle && collectionHasFilter(routeHandle) ? (
            <SortMenu
              handle={routeHandle}
              sort={sort}
              onChange={setSort}
              className="w-full h-full flex items-center justify-center"
            />
          ) : null
        }
      />
    </header>
  );
}

// ---------------------------------------------------------------------------
// The stone wall. Drawn here until Julia has drawn a wall for phones.

const PER_ROW = 4;
const ROW_H = 46; // px; a comfortable size for a thumb

// A number between -1 and 1 that is always the same for the same place, so
// the stones look hand-drawn but never jump about.
const wobble = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return (v - Math.floor(v)) * 2 - 1;
};

function PhoneWall({
  subs,
  activeHandle,
  search,
  filter,
}: {
  subs: SubCategory[];
  activeHandle: string | null;
  search: string;
  filter: React.ReactNode;
}) {
  type Stone = { key: string; size: number; content: React.ReactNode };
  const stones: Stone[] = subs.map((child) => {
    const active = child.handle === activeHandle;
    return {
      key: child.handle,
      size: child.label.length + 5,
      content: (
        <Link
          to={`/collections/${child.handle}${search}`}
          aria-current={active ? "page" : undefined}
          className="w-full h-full flex items-center justify-center"
        >
          <span className={active ? "underline underline-offset-4 decoration-1" : ""}>{child.label}</span>
        </Link>
      ),
    };
  });
  if (filter) stones.push({ key: "filter", size: 12, content: filter });
  // Pages without sub-categories: one course of empty stones.
  if (!stones.length) [13, 9, 15, 11].forEach((size, i) => stones.push({ key: `empty-${i}`, size, content: null }));

  const rows: Stone[][] = [];
  for (let i = 0; i < stones.length; i += PER_ROW) rows.push(stones.slice(i, i + PER_ROW));

  // The lines, 390 wide (stretched to the screen's width).
  const W = 390;
  let d = "";
  for (let r = 0; r <= rows.length; r++) {
    const y = r * ROW_H;
    d += `M0 ${(y + wobble(r)).toFixed(1)}`;
    for (let i = 1; i <= 9; i++) {
      d += `L${(i === 9 ? W : (i * W) / 9 + wobble(r * 31 + i) * 8).toFixed(1)} ${(y + wobble(r * 17 + i * 3) * 1.3).toFixed(1)}`;
    }
  }
  rows.forEach((row, r) => {
    const total = row.reduce((sum, s) => sum + s.size, 0);
    let x = 0;
    row.slice(0, -1).forEach((s, i) => {
      x += (s.size / total) * W;
      const seed = r * 13 + i * 7;
      const y = r * ROW_H;
      d += `M${(x + wobble(seed)).toFixed(1)} ${y + 1}`;
      [15, 30, ROW_H - 1].forEach((dy, k) => {
        d += `L${(x + wobble(seed + k + 1) * 2).toFixed(1)} ${y + dy}`;
      });
    });
  });

  return (
    <nav aria-label="Categories" className="relative w-full" style={{ height: rows.length * ROW_H }}>
      <svg
        aria-hidden="true"
        viewBox={`0 0 ${W} ${rows.length * ROW_H}`}
        preserveAspectRatio="none"
        className="phone-wall absolute inset-0 !w-full !h-full overflow-visible pointer-events-none"
      >
        <path d={d} fill="none" stroke="#000" strokeOpacity="0.6" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {rows.map((row, r) => (
        <div key={r} className="relative flex font-cormorant font-medium text-black stone-size leading-none whitespace-nowrap" style={{ height: ROW_H }}>
          {row.map((s) => (
            <div key={s.key} className="min-w-0 h-full" style={{ flex: `${s.size} 1 0` }}>
              {s.content}
            </div>
          ))}
        </div>
      ))}
    </nav>
  );
}
