import * as React from "react";
import { Link } from "react-router-dom";

// The shop pages' upper corners, like the home page's (HomeCorners) but in
// the footer's black lettering (Julia, 23 Dec): "Exit" (back out to the
// crown; "Enter" sits in the same corner there) and "Stuckholm". They stay in
// place when you scroll. The lower corners are the clock and the year
// (SiteFooter).
// A "Stuck?" guide to the portals was tried in the right corner and taken
// out for now; it is in commit 206278b (src/components/StuckHelp.tsx).
export function ShopCorners() {
  // Over the products the letters are filled white, so they stay readable.
  const [filled, setFilled] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setFilled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  const corner = `fixed top-0 z-30 p-[max(1.1vw,14px)] blackletter-outline footer-date-size leading-none whitespace-nowrap corner-fill ${filled ? "is-filled" : ""}`;
  return (
    <>
      <Link to="/" aria-label="Exit, to the home page" className={`${corner} shop-corner left-0`}>
        Exit
      </Link>
      <p className={`${corner} pointer-events-none right-0`}>Stuckholm</p>
    </>
  );
}
