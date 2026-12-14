import * as React from "react";
import houseUrl from "@/assets/enter-house.png?inline";

// Her house sketch (on its white paper) drifting around the home page and
// bouncing off the screen edges, like the old DVD screensaver logo.
// Clicking it goes into the shop, same as clicking the crown.

const SPEED = 110; // pixels per second, in each direction

export function BouncingHouse({ onEnter }: { onEnter: () => void }) {
  const ref = React.useRef<HTMLButtonElement>(null);

  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    // Start somewhere random, heading diagonally.
    let x = Math.random() * Math.max(0, window.innerWidth - el.offsetWidth);
    let y = Math.random() * Math.max(0, window.innerHeight - el.offsetHeight);
    let vx = (Math.random() < 0.5 ? -1 : 1) * SPEED;
    let vy = (Math.random() < 0.5 ? -1 : 1) * SPEED;
    let last = performance.now();
    let frame = 0;

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const maxX = Math.max(0, window.innerWidth - el.offsetWidth);
      const maxY = Math.max(0, window.innerHeight - el.offsetHeight);
      if (!reduce) {
        x += vx * dt;
        y += vy * dt;
      }
      if (x <= 0) { x = 0; vx = Math.abs(vx); }
      if (x >= maxX) { x = maxX; vx = -Math.abs(vx); }
      if (y <= 0) { y = 0; vy = Math.abs(vy); }
      if (y >= maxY) { y = maxY; vy = -Math.abs(vy); }
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onEnter}
      aria-label="Enter the shop"
      className="fixed left-0 top-0 z-20 w-[48vw] max-w-[340px] bg-white p-2 sm:p-3 cursor-pointer will-change-transform"
    >
      <img src={houseUrl} alt="" draggable={false} className="block w-full h-auto select-none" />
    </button>
  );
}
