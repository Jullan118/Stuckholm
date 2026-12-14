import * as React from "react";
import { useNavigate } from "react-router-dom";
import { StuckholmGlobe } from "@/components/StuckholmGlobe";
import { BouncingHouse } from "@/components/BouncingHouse";
import { ZoomSlider } from "@/components/ZoomSlider";

// The home page is one locked screen out in space: the crown in the middle
// and her house drifting around behind it, bouncing off the edges. No
// scrolling. Clicking the crown or the house goes straight to 1st hand.
export function Home() {
  const navigate = useNavigate();
  const enter = React.useCallback(() => navigate("/collections/1sthand"), [navigate]);
  const houseRef = React.useRef<HTMLDivElement>(null);
  const downRef = React.useRef<{ x: number; y: number } | null>(null);
  // Zoom slider value: 1 = zoomed in, 0 = normal, -1 = zoomed out.
  const zoomRef = React.useRef(0);

  // Lock the page while on home, so it can't be scrolled down.
  React.useEffect(() => {
    const root = document.documentElement;
    const prev = { html: root.style.overflow, body: document.body.style.overflow };
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      root.style.overflow = prev.html;
      document.body.style.overflow = prev.body;
    };
  }, []);

  // Is the pointer over the house? Used for clicks below, and by the crown's
  // canvas to show the same hand + "Enter" over the house as over the crown.
  const overHouseRef = React.useRef<((x: number, y: number) => boolean) | null>(null);
  overHouseRef.current = (x, y) => {
    const r = houseRef.current?.getBoundingClientRect();
    return !!r && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
  };

  // The house is behind the crown's canvas, so check clicks here: a short
  // press and release over the house goes in (a longer move is a drag).
  const onPointerDown = (e: React.PointerEvent) => {
    downRef.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const down = downRef.current;
    downRef.current = null;
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 6) return;
    if (overHouseRef.current?.(e.clientX, e.clientY)) enter();
  };

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-black overscroll-none touch-none"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <BouncingHouse houseRef={houseRef} />
      <div className="absolute inset-0">
        <StuckholmGlobe scrollProgress={0} onEnter={enter} transparentSky zoomRef={zoomRef} extraHoverRef={overHouseRef} />
      </div>
      <ZoomSlider valueRef={zoomRef} />
    </div>
  );
}
