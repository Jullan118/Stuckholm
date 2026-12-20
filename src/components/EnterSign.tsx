import * as React from "react";

// Where the crown is on screen, in pixels: its middle (x) and its top edge.
export type CrownTop = { x: number; top: number };

// The word "Enter" as plain black text in a tight white box (the site's own font,
// Cormorant Garamond, no margin, like the menu words on zero-editions.org), standing just above the crown on the home page. It follows the crown's
// top when you zoom, and never goes off the top of the screen.
// The mouse passes through it: the home page checks whether a click landed on
// it (see signRef), so the hand cursor and dragging work as over the crown.
// With the keyboard it is an ordinary button.
const GAP = 36; // pixels between the word and the crown
const MARGIN = 12; // smallest distance to the top of the screen

export function EnterSign({
  signRef,
  crownTopRef,
  onEnter,
}: {
  signRef: React.RefObject<HTMLButtonElement>;
  crownTopRef: React.MutableRefObject<CrownTop | null>;
  onEnter: () => void;
}) {
  React.useEffect(() => {
    let frame = 0;
    const tick = () => {
      frame = requestAnimationFrame(tick);
      const el = signRef.current;
      if (!el) return;
      // Until the crown has loaded: about where its top will be.
      const crown = crownTopRef.current ?? { x: window.innerWidth / 2, top: window.innerHeight * 0.3 };
      const x = crown.x - el.offsetWidth / 2;
      const y = Math.max(MARGIN, crown.top - GAP - el.offsetHeight);
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [signRef, crownTopRef]);

  return (
    <button
      ref={signRef}
      type="button"
      onClick={onEnter}
      className="absolute left-0 top-0 z-[5] pointer-events-none bg-white text-black text-[22px] !leading-[1.1] whitespace-nowrap p-0"
    >
      Enter
    </button>
  );
}
