import * as React from "react";
import { Link } from "react-router-dom";

// Today's date and time in Stockholm, e.g. "15 November 19:41:07". It is the
// same for every visitor, wherever they are.
function stockholmNow() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Stockholm",
    day: "numeric",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { date: `${get("day")} ${get("month")}`, time: `${get("hour")}:${get("minute")}:${get("second")}` };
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
const LINK_SCALE = 1.2; // the links are drawn this much bigger than that fit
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
      const size = L * LINK_SCALE;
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
        const wide = window.matchMedia("(min-width: 1024px)").matches;
        yearEl.style.marginRight = wide ? `${-gap}px` : "";
      }
      // Likewise the date's first digit: pull it left by the empty space
      // before its ink, so it starts on the links' left edge.
      const first = (dateEl.textContent ?? "").trim().charAt(0);
      if (first) {
        ctx.font = `${D}px ${dateStyle.fontFamily}`;
        const m = ctx.measureText(first);
        dateEl.style.marginLeft = `${m.actualBoundingBoxLeft}px`;
      }
    };

    fit();
    document.fonts?.ready.then(fit);
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [dateRef, linksRef, yearRef]);
}

// Light grey = the fill of the date's letters (#ccc at 50% on white);
// black on hover.
const linkClass = "font-cormorant font-normal text-[#e6e6e6] hover:text-black transition-colors";

// Site-wide footer, at the bottom of every page (in normal document flow).
// Left: the live date and time in Stockholm. Right: the info links over the year.
// Right: "©" and the year. Date and year in the outlined blackletter display
// font; the links small, in Cormorant Garamond semibold.
export function SiteFooter() {
  const [now, setNow] = React.useState(stockholmNow);
  const dateRef = React.useRef<HTMLParagraphElement>(null);
  const linksRef = React.useRef<HTMLDivElement>(null);
  const yearRef = React.useRef<HTMLParagraphElement>(null);
  useFitLinksToDate(dateRef, linksRef, yearRef);

  // Update every second, for the seconds.
  React.useEffect(() => {
    const timer = window.setInterval(() => {
      setNow((prev) => {
        const next = stockholmNow();
        return next.date === prev.date && next.time === prev.time ? prev : next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    // Side margins = the grid's outermost lines. Wide screens: links over the
    // date at the left, links (right-aligned) over the year at the right.
    // Narrow screens: everything stacks at the left.
    <footer className="relative z-10 w-full mt-32 sm:mt-48 pl-[3.4905%] pr-[2.901%] pb-6 sm:pb-8 flex flex-col gap-y-8 lg:flex-row lg:justify-between lg:items-end text-black">
      {/* Left: Shipping, Returns, Insta over the date. Right: Terms,
          Privacy, Contact over the year. The links' size is set by
          useFitLinksToDate (from the height of the clock's digits). */}
      <div className="flex flex-col items-start gap-y-6">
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
      <p ref={dateRef} className="blackletter-outline footer-date-size leading-none whitespace-nowrap">
        {now.date}{" "}
        <span className="ml-[0.35em]">
          {/* Each character gets a fixed width, so the clock is always equally
              wide and nothing next to it moves when the seconds change. */}
          {now.time.split("").map((ch, i) => (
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
      </div>

      <div className="flex flex-col items-start lg:items-end gap-y-6">
        <div data-footer-links className="flex flex-col items-start lg:items-end footer-link-half leading-none lg:text-right">
          <Link to="/terms" className={linkClass}>Terms</Link>
          <Link to="/privacy" className={linkClass}>Privacy</Link>
          <Link to="/contact" className={linkClass}>Contact</Link>
        </div>
            <p ref={yearRef} className="blackletter-outline footer-date-size leading-none whitespace-nowrap lg:text-right"><span className="text-[0.55em] align-[0.35em] mr-[0.3em]">©</span>{stockholmYear()}</p>
      </div>
    </footer>
  );
}
