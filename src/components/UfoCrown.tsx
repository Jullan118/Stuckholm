import * as React from "react";
import { Link } from "react-router-dom";
import { Safe3D } from "@/components/Safe3D";
import { TowerGlobe } from "@/components/StuckholmGlobe";
// Her drawing of the beam of light (14 Dec), and a mask of the sky in the
// header drawing (white = sky), made from the drawing: the crown only shows
// where there is sky, so it disappears behind the castle, hills and trees.
import beamUrl from "@/assets/ufo-beam.png?inline";
import skyMaskUrl from "@/assets/house6/sky-mask.png?inline";

// The small crown in the shop header, flying around the sky like a UFO
// (Julia, 14 Dec): it drifts slowly and bounces off the edges of the sky
// with her drawn beam of light under it. It roams the whole sky and dips a
// little down behind the castle (hidden there by the sky mask). On phones it
// stays in the part of the drawing that shows. Clicking it goes home.

const SPEED = 18; // pixels per second, in each direction
// How far down the crown's box may go, as a share of the header's height
// (drawing units 620 of 965): a bit below the castle roofs, so it can dip
// behind the house.
const LOWEST = 620 / 965;

// highest: how far above the drawing's top edge the crown's box may go, as a
// share of the box (its upper quarter is empty). Used by the low phone header.
export function UfoCrown({ lowest = LOWEST, highest = 0 }: { lowest?: number; highest?: number }) {
  const ref = React.useRef<HTMLAnchorElement>(null);

  React.useEffect(() => {
    const el = ref.current;
    const box = el?.parentElement;
    if (!el || !box) return;
    // On phones only part of the drawing shows (the header crops it).
    const crop = box.closest(".house-crop") as HTMLElement | null;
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
      const b = box.getBoundingClientRect();
      const c = crop ? crop.getBoundingClientRect() : b;
      const size = el.offsetWidth; // the crown's square box
      const minX = Math.max(0, c.left - b.left);
      const maxX = Math.max(minX, Math.min(b.width, c.right - b.left) - size);
      const minY = -size * highest;
      const maxY = Math.max(minY, b.height * lowest - size);
      // Start where the crown used to be: top right of what shows.
      if (x < 0) { x = minX + (maxX - minX) * 0.92; y = minY; }
      if (!reduce) { x += vx * dt; y += vy * dt; }
      if (x <= minX) { x = minX; vx = Math.abs(vx); }
      if (x >= maxX) { x = maxX; vx = -Math.abs(vx); }
      if (y <= minY) { y = minY; vy = Math.abs(vy); }
      if (y >= maxY) { y = maxY; vy = -Math.abs(vy); }
      el.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [lowest, highest]);

  return (
    <Link
      ref={ref}
      to="/"
      aria-label="Stuck in Stuckholm, home"
      className="ufo-crown pointer-events-auto absolute left-0 top-0 block will-change-transform"
    >
      {/* The crown's square canvas; the crown fills its upper middle. */}
      <div className="ufo-lift">
      <div className="aspect-square w-full">
        <Safe3D><TowerGlobe /></Safe3D>
      </div>
      {/* The beam starts right under the crown's rim. */}
      <div className="ufo-beam relative mx-auto">
        <img src={beamUrl} alt="" draggable={false} className="block w-full h-auto select-none" />
        {/* Now and then the beam lights up blue and the crown lifts a
            little, as if it is pulling something up (her wish, 14 Dec). */}
        <div className="ufo-glow" aria-hidden="true" />
        <div className="ufo-glow-pool" aria-hidden="true" />
      </div>
      </div>
    </Link>
  );
}

// The sky over the whole header drawing, masked so that only the sky shows.
// Phones pass the mask of their own cut of the drawing (PhoneHeader).
export function UfoSky({
  maskUrl = skyMaskUrl,
  lowest,
  highest,
}: {
  maskUrl?: string;
  lowest?: number;
  highest?: number;
}) {
  const mask = `url(${maskUrl})`;
  return (
    <div
      className="pointer-events-none absolute inset-0 z-30"
      style={{
        maskImage: mask,
        WebkitMaskImage: mask,
        maskSize: "100% 100%",
        WebkitMaskSize: "100% 100%",
      } as React.CSSProperties}
    >
      <UfoCrown lowest={lowest} highest={highest} />
    </div>
  );
}
