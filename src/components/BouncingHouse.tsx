import * as React from "react";
import houseUrl from "@/assets/enter-house.png?inline";

// Her house sketch drifting around the home page and
// bouncing off the screen edges, like the old DVD screensaver logo.
// Clicking it goes into the shop, same as clicking the crown.

const SPEED = 27.5; // pixels per second, in each direction

// It sits behind the crown's canvas, so it can't take clicks itself: the
// home page checks whether a click landed on it (see houseRef).
export function BouncingHouse({ houseRef }: { houseRef: React.RefObject<HTMLDivElement> }) {
  const ref = houseRef;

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
    <div
      ref={ref}
      aria-hidden="true"
      className="absolute left-0 top-0 w-[24vw] max-w-[170px] pointer-events-none will-change-transform opacity-60"
    >
      <img src={houseUrl} alt="" draggable={false} className="block w-full h-auto select-none" />
    </div>
  );
}
