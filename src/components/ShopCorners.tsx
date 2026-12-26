import { Link } from "react-router-dom";
import { CartTag } from "@/components/CartTag";

// The shop pages' upper corners, like the home page's (HomeCorners) but in
// the footer's black lettering (Julia, 23 Dec): "Exit" (back out to the
// crown; "Enter" sits in the same corner there) and "Stuckholm". They stay in
// place when you scroll. The lower corners are the clock and the year
// (SiteFooter).
// A "Stuck?" guide to the portals was tried in the right corner and taken
// out for now; it is in commit 206278b (src/components/StuckHelp.tsx).
export function ShopCorners() {
  // Filled white, exactly like the clock and the year in the lower corners
  // (Julia, 26 Dec: all four corners the same), also over the products.
  // Phones: toned down to 50 %, and the cart takes the year's corner.
  const corner = `fixed top-0 z-30 p-[max(1.1vw,14px)] blackletter-outline footer-date-size leading-none whitespace-nowrap corner-fill is-filled max-sm:opacity-50`;
  return (
    <>
      <Link to="/" aria-label="Exit, to the home page" className={`${corner} shop-corner left-0`}>
        Exit
      </Link>
      <p className={`${corner} pointer-events-none right-0`}>Stuckholm</p>
      <CartTag className="sm:hidden fixed right-0 bottom-0 z-30" />
    </>
  );
}
