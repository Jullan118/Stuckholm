import * as React from "react";
import { Link } from "react-router-dom";
import { NatureQuote } from "@/components/NatureQuote";
import { useCart } from "@/lib/cart";
import firsthandSvg from "@/assets/house6/firsthand.svg?raw";
import secondhandSvg from "@/assets/house6/secondhand.svg?raw";
import artSvg from "@/assets/house6/art.svg?raw";
import debtSvg from "@/assets/house6/debt.svg?raw";
import exhibitSvg from "@/assets/house6/exhibit.svg?raw";

// How to find your way, behind "Stuck?" in the shop's upper right corner:
// the castle's own portals, white on black, with a line about each. They are
// links, so you can go straight there from here.
const PLACES: { name: string; text: string; svg: string; to?: string }[] = [
  { name: "1st hand", text: "New clothes with our own prints.", svg: firsthandSvg, to: "/collections/1sthand" },
  { name: "2nd hand", text: "Used clothes. There is only one of each.", svg: secondhandSvg, to: "/collections/2nd-all" },
  { name: "Art", text: "Things made by hand.", svg: artSvg, to: "/collections/artwork" },
  { name: "Settle your debt", text: "Your cart. This is where you pay.", svg: debtSvg },
  { name: "Exhibit", text: "A room with art to walk around in.", svg: exhibitSvg, to: "/exhibit" },
];

export function StuckHelp({ onClose }: { onClose: () => void }) {
  const { openCart } = useCart();
  const closeRef = React.useRef<HTMLButtonElement>(null);
  React.useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      before?.focus({ preventScroll: true });
    };
  }, [onClose]);

  const pad = "p-[max(1.1vw,14px)]";
  const item =
    "group flex w-full sm:flex-col items-center sm:justify-start gap-5 sm:gap-6 text-left sm:text-center outline-none";
  return (
    <div role="dialog" aria-modal="true" aria-label="How to find your way" className="fixed inset-0 z-40 overflow-y-auto bg-black text-white">
      <div className="min-h-full flex flex-col">
        <div className="flex justify-between items-start">
          <h2 className={`corner-text leading-none ${pad}`}>Stuck?</h2>
          <button ref={closeRef} type="button" onClick={onClose} className={`corner-text corner-button leading-none ${pad}`}>
            Close
          </button>
        </div>
        <div className="flex-1 flex flex-col justify-center gap-7 sm:gap-12 px-[max(4vw,20px)] py-6">
          <div className="flex flex-col items-center gap-3 sm:gap-5 text-center">
            <NatureQuote className="text-[25px] sm:text-[clamp(28px,2.9vw,42px)] leading-tight" />
            <p className="text-[18px] sm:text-[22px] leading-snug">The portals are the menu. Pick one.</p>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-5 gap-y-5 sm:gap-x-6 w-full max-w-[1280px] mx-auto">
            {PLACES.map((p) => {
              const inner = (
                <>
                  <span
                    aria-hidden="true"
                    className="stuck-art block shrink-0 w-[72px] h-[84px] sm:w-full sm:h-[24vh]"
                  >
                    <span className="house-portal-art block" dangerouslySetInnerHTML={{ __html: p.svg }} />
                  </span>
                  <span className="block">
                    <span className="block font-blackletter text-[24px] sm:text-[clamp(22px,2.1vw,32px)] leading-tight group-hover:underline group-focus-visible:underline underline-offset-4 decoration-1">
                      {p.name}
                    </span>
                    <span className="block mt-1 text-[18px] sm:text-[20px] leading-snug">{p.text}</span>
                  </span>
                </>
              );
              return (
                <li key={p.name} className="flex">
                  {p.to ? (
                    <Link to={p.to} onClick={onClose} className={item}>{inner}</Link>
                  ) : (
                    <button type="button" onClick={() => { onClose(); openCart(); }} className={item}>{inner}</button>
                  )}
                </li>
              );
            })}
          </ul>
          <p className="text-center text-[18px] sm:text-[20px] leading-snug max-w-[34em] mx-auto text-balance">
            Inside a portal, the words on the stone wall sort what you see. Exit takes you back to the crown.
          </p>
        </div>
      </div>
    </div>
  );
}
