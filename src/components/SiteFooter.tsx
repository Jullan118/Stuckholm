import * as React from "react";
import { Link } from "react-router-dom";

// The time in Stockholm, e.g. "19:41:07". It is the same for every visitor,
// wherever they are.
function stockholmNow() {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Stockholm",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
}

function stockholmYear() {
  return new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Stockholm", year: "numeric" }).format(new Date());
}

// The info links are in the body font, Cormorant Garamond, in light grey (RGB 180, 180, 180).
// Fits the two lines of links to the date: the tops of the first-line words
// (Shipping, Terms, Insta) line up with the top of the clock's digits, and
// the bottom of the "y" in "Privacy" with the bottom of the digits. Measured from the real fonts in
// the browser (after they have loaded), and again when the window resizes.
const LINK_LINE_HEIGHT = 0.95; // line spacing used to size the links (see below)
const LINK_SCALE = 1.49; // the links are drawn this much bigger than that fit
const LINK_LINE_SPACING = 1.45; // and with this line spacing (in their own size)

function useFitLinksToDate(
  dateRef: React.RefObject<HTMLElement>,
  linksRef: React.RefObject<HTMLElement>,
  yearRef: React.RefObject<HTMLElement>
) {
  React.useLayoutEffect(() => {
    const ctx = document.createElement("canvas").getContext("2d");
    if (!ctx) return;

    const fit = () => {
      const dateEl = dateRef.current;
      const linksEl = linksRef.current;
      if (!dateEl || !linksEl) return;
      const dateStyle = getComputedStyle(dateEl);
      const D = parseFloat(dateStyle.fontSize);
      const linkFamily = getComputedStyle(linksEl).fontFamily;
      const linkWeight = getComputedStyle(linksEl.querySelector("a") ?? linksEl).fontWeight;

      // Date: where the digits' ink sits inside its one-line box (line height = D).
      ctx.font = `${D}px ${dateStyle.fontFamily}`;
      const digits = ctx.measureText("0123456789");
      const dBaseline = (D - (digits.fontBoundingBoxAscent + digits.fontBoundingBoxDescent)) / 2 + digits.fontBoundingBoxAscent;
      const dInkTop = dBaseline - digits.actualBoundingBoxAscent;
      const dInkBottom = dBaseline + digits.actualBoundingBoxDescent;

      // Links, measured at 100 px and scaled.
      ctx.font = `${linkWeight} 100px ${linkFamily}`;
      const top = ctx.measureText("Shipping Terms Insta");
      const bottom = ctx.measureText("Returns Privacy Contact");
      const cap = top.actualBoundingBoxAscent / 100;
      const desc = bottom.actualBoundingBoxDescent / 100;
      const fAsc = top.fontBoundingBoxAscent / 100;
      const fDesc = top.fontBoundingBoxDescent / 100;

      // The two lines of links span exactly the digits' ink: tops of the
      // first-line words on the digits' top, the "y" of "Privacy" on their
      // bottom. Ink height of the two lines = one line step + cap + descender.
      const L = (dInkBottom - dInkTop) / (LINK_LINE_HEIGHT + cap + desc);
      const lineH = LINK_LINE_HEIGHT * L;
      const lBaseline = (lineH - (fAsc + fDesc) * L) / 2 + fAsc * L;
      const lInkTop = lBaseline - cap * L;

      void lineH;
      void lInkTop;
      const size = Math.max(L * LINK_SCALE, 12); // never below 12 px (phones)
      // Both link columns (over the date and over the year) get this size.
      const cols = linksEl.closest("footer")?.querySelectorAll<HTMLElement>("[data-footer-links]") ?? [linksEl];
      cols.forEach((el) => {
        el.style.fontSize = `${size}px`;
        el.style.lineHeight = `${size * LINK_LINE_SPACING}px`;
      });

      // The year's last digit has some empty space to its right inside its
      // box; pull it right by that much so its ink ends on the same vertical
      // line as the links' right edge.
      const yearEl = yearRef.current;
      if (yearEl) {
        const t = yearEl.textContent ?? "";
        const last = t.slice(-1);
        ctx.font = `${D}px ${dateStyle.fontFamily}`;
        const m = ctx.measureText(last);
        const gap = m.width - m.actualBoundingBoxRight;
        yearEl.style.marginRight = `${-gap}px`;
      }
      // Likewise the clock's first digit: pull it left by the empty space
      // before its ink (it is centred in a box 0.62em wide), so it starts on
      // the links' left edge.
      const first = (dateEl.textContent ?? "").trim().charAt(0);
      if (first) {
        ctx.font = `${D}px ${dateStyle.fontFamily}`;
        const m = ctx.measureText(first);
        dateEl.style.marginLeft = `${m.actualBoundingBoxLeft - (0.62 * D - m.width) / 2}px`;
      }
    };

    fit();
    document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [dateRef, linksRef, yearRef]);
}

// Grey #97989a; black on hover.
const linkClass = "font-cormorant font-normal text-[#97989a] hover:text-black transition-colors";

// Site-wide footer, at the bottom of every page (in normal document flow).
// Left: the live time in Stockholm. Right: the info links over the year.
// Right: "©" and the year. Time and year in the outlined blackletter display
// font; the links small, in Cormorant Garamond semibold.
export function SiteFooter() {
  const [now, setNow] = React.useState(stockholmNow);
  const dateRef = React.useRef<HTMLParagraphElement>(null);
  const linksRef = React.useRef<HTMLDivElement>(null);
  const yearRef = React.useRef<HTMLParagraphElement>(null);
  useFitLinksToDate(dateRef, linksRef, yearRef);

  // Update every second, for the seconds.
  React.useEffect(() => {
    const timer = window.setInterval(() => setNow(stockholmNow()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // The clock and the year stay in the screen's lower corners the whole time,
  // filled white so they can be read over the products; at the very bottom
  // they sit under the links, see-through as before.
  const [atBottom, setAtBottom] = React.useState(false);
  React.useEffect(() => {
    const check = () =>
      setAtBottom(window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8);
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    // The page grows when the products have loaded.
    const grown = new ResizeObserver(check);
    if (dateRef.current?.closest("main")) grown.observe(dateRef.current.closest("main")!);
    return () => {
      grown.disconnect();
      window.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  const pinned = `fixed bottom-[max(1.1vw,14px)] pointer-events-none corner-fill ${atBottom ? "" : "is-filled"}`;

  return (
    // Side margins = the grid's outermost lines. Links over the date at the
    // left, links (right-aligned) over the year at the right; the same on
    // phones, where date, time and year share one row.
    <footer className="relative z-30 w-full mt-32 sm:mt-48 px-[max(1.1vw,14px)] pb-[max(1.1vw,14px)] flex flex-row justify-between items-end gap-x-4 text-black">
      {/* Left: Shipping, Returns, Insta over the date. Right: Terms,
          Privacy, Contact over the year. The links' size is set by
          useFitLinksToDate (from the height of the clock's digits). */}
      <div className="flex flex-col items-start gap-y-4 sm:gap-y-6">
        <div ref={linksRef} data-footer-links className="flex flex-col items-start footer-link-half leading-none">
          <Link to="/shipping" className={linkClass}>Shipping</Link>
          <Link to="/returns" className={linkClass}>Returns</Link>
          <a
            href="https://www.instagram.com/stuckholm.se/"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            Insta
          </a>
        </div>
      <p ref={dateRef} className={`${pinned} left-[max(1.1vw,14px)] blackletter-outline footer-date-size leading-none whitespace-nowrap`}>
        <span>
          {/* Each character gets a fixed width, so the clock is always equally
              wide and nothing next to it moves when the seconds change. */}
          {now.split("").map((ch, i) => (
            <span
              key={i}
              className="inline-block text-center"
              style={{ width: ch === ":" ? "0.3em" : "0.62em" }}
            >
              {ch}
            </span>
          ))}
        </span>
      </p>
      {/* The clock's place in the footer. */}
      <div aria-hidden="true" className="footer-date-size h-[1em]" />
      </div>

      <div className="flex flex-col items-end gap-y-4 sm:gap-y-6">
        <div data-footer-links className="flex flex-col items-end footer-link-half leading-none text-right">
          <Link to="/terms" className={linkClass}>Terms</Link>
          <Link to="/privacy" className={linkClass}>Privacy</Link>
          <Link to="/contact" className={linkClass}>Contact</Link>
        </div>
            <p ref={yearRef} className={`${pinned} right-[max(1.1vw,14px)] blackletter-outline footer-date-size leading-none whitespace-nowrap text-right`}><span className="text-[0.55em] align-[0.35em] mr-[0.3em]">©</span>{stockholmYear()}</p>
        <div aria-hidden="true" className="footer-date-size h-[1em]" />
      </div>
    </footer>
  );
}
