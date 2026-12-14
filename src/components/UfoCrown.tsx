import * as React from "react";
import { Link } from "react-router-dom";
import { TowerGlobe } from "@/components/StuckholmGlobe";

// The small crown in the shop header, flying around the sky like a UFO
// (Julia, 14 Dec): it drifts slowly and bounces off the edges of the sky
// (the part of the drawing above the castle roofs), with a pale beam of
// light under it, after her sketch. Clicking it goes home.

const SPEED = 18; // pixels per second, in each direction

// The beam under the crown: two slanting sides, a few broken streaks
// inside, and a scribbled oval of light on the ground. Pale grey lines.
function Beam() {
  return (
    <svg viewBox="0 0 100 130" className="block w-full h-auto" fill="none" aria-hidden="true">
      <g stroke="#cfcfcf" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke">
        {/* Sides */}
        <path d="M38 2 C36 30 24 70 13 116" vectorEffect="non-scaling-stroke" />
        <path d="M40 3 C38 32 27 72 16 114" vectorEffect="non-scaling-stroke" />
        <path d="M62 2 C66 34 76 76 86 116" vectorEffect="non-scaling-stroke" />
        {/* Broken streaks */}
        <path d="M42 8 L40 30 M44 14 L43 26 M41 36 L39 48" vectorEffect="non-scaling-stroke" />
        <path d="M52 10 L53 22 M56 8 L58 34 M59 40 L61 56" vectorEffect="non-scaling-stroke" />
        <path d="M47 20 C46 26 48 30 46 36" vectorEffect="non-scaling-stroke" />
        <path d="M63 52 L66 70 M58 64 L59 74 M67 80 L69 94" vectorEffect="non-scaling-stroke" />
        <path d="M37 52 L35 60" vectorEffect="non-scaling-stroke" />
        {/* The oval of light on the ground, scribbled */}
        <path d="M14 117 C20 109 78 108 88 116 C92 124 70 128 50 128 C26 128 10 124 14 117 Z" vectorEffect="non-scaling-stroke" />
        <path d="M24 122 L44 114 M30 124 L56 113 M40 125 L66 114 M50 125 L74 115 M60 124 L82 117" vectorEffect="non-scaling-stroke" />
      </g>
    </svg>
  );
}

export function UfoCrown() {
  const ref = React.useRef<HTMLAnchorElement>(null);

  React.useEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let x = -1;
    let y = -1;
    let vx = -SPEED;
    let vy = SPEED * 0.6;
    let last = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const maxX = Math.max(0, box.clientWidth - el.offsetWidth);
      const maxY = Math.max(0, box.clientHeight - el.offsetHeight);
      // Start where the crown used to be: top right.
      if (x < 0) { x = maxX * 0.92; y = 0; }
      if (!reduce) { x += vx * dt; y += vy * dt; }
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
    <Link
      ref={ref}
      to="/"
      aria-label="Stuck in Stuckholm, home"
      className="ufo-crown pointer-events-auto absolute left-0 top-0 block will-change-transform"
    >
      {/* The crown's square canvas; the crown fills its upper middle. */}
      <div className="aspect-square w-full">
        <TowerGlobe />
      </div>
      {/* The beam starts right under the crown's rim. */}
      <div className="ufo-beam mx-auto">
        <Beam />
      </div>
    </Link>
  );
}
