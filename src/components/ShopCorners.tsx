import * as React from "react";
import { Link } from "react-router-dom";
import { PhonePortals } from "@/components/PhonePortals";
import { useMedia } from "@/lib/useMedia";
import { CartTag } from "@/components/CartTag";

// The shop pages' upper corners, like the home page's (HomeCorners) but in
// the footer's black lettering (Julia, 23 Dec): "Exit" (back out to the
// crown; "Enter" sits in the same corner there) and "Stuckholm". They stay in
// place when you scroll. The lower corners are the clock and the year
// (SiteFooter).
// A "Stuck?" guide to the portals was tried in the right corner and taken
// out for now; it is in commit 206278b (src/components/StuckHelp.tsx).
export function ShopCorners({ pathname }: { pathname: string }) {
  const isPhone = useMedia("(max-width: 639px)");
  const past = usePastCastle(isPhone);
  // Filled white, exactly like the clock and the year in the lower corners
  // (Julia, 26 Dec: all four corners the same), also over the products.
  // Phones: toned down to 50 %, and the cart takes the year's corner. Once
  // the castle has scrolled away, the row of portals comes up at the bottom
  // (PhonePortals) and the corners step back.
  const corner = `fixed top-0 z-30 p-[max(1.1vw,14px)] blackletter-outline footer-date-size leading-none whitespace-nowrap corner-fill is-filled transition-opacity duration-300 ${
    past ? "opacity-0 pointer-events-none" : "max-sm:opacity-50"
  }`;
  return (
    <>
      <Link to="/" aria-label="Exit, to the home page" className={`${corner} shop-corner left-0`}>
        Exit
      </Link>
      <p className={`${corner} pointer-events-none right-0`}>Stuckholm</p>
      {isPhone && <PhonePortals pathname={pathname} shown={past} />}
      <CartTag className="sm:hidden fixed right-0 bottom-0 z-30" />
    </>
  );
}

// Phones: whether the castle's portals (the picture is 408/680 of the width
// high, see PhoneHeader) have scrolled out of sight.
function usePastCastle(isPhone: boolean) {
  const [past, setPast] = React.useState(false);
  React.useEffect(() => {
    if (!isPhone) {
      setPast(false);
      return;
    }
    const check = () => setPast(window.scrollY > window.innerWidth * 0.56);
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, [isPhone]);
  return past;
}
