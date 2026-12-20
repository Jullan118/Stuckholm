import * as React from "react";
import { useNavigate } from "react-router-dom";
import { StuckholmGlobe } from "@/components/StuckholmGlobe";
import { EnterSign, type CrownTop } from "@/components/EnterSign";
import { ZoomSlider } from "@/components/ZoomSlider";

// The home page is one locked screen out in space: the crown in the middle
// and the word "Enter" above it. No
// scrolling. Clicking the crown or the word goes straight to 1st hand.
export function Home() {
  const navigate = useNavigate();
  const enter = React.useCallback(() => navigate("/collections/1sthand"), [navigate]);
  const signRef = React.useRef<HTMLButtonElement>(null);
  const crownTopRef = React.useRef<CrownTop | null>(null);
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

  // Is the pointer over the word? Used for clicks below, and by the crown's
  // canvas to show the same hand + "Enter" over the word as over the crown.
  const overSignRef = React.useRef<((x: number, y: number) => boolean) | null>(null);
  overSignRef.current = (x, y) => {
    const r = signRef.current?.getBoundingClientRect();
    const slop = 12; // the word is small: a little room around it counts too
    return !!r && x >= r.left - slop && x <= r.right + slop && y >= r.top - slop && y <= r.bottom + slop;
  };

  // The mouse passes through the word, so check clicks here: a short
  // press and release over it goes in (a longer move is a drag).
  const onPointerDown = (e: React.PointerEvent) => {
    downRef.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const down = downRef.current;
    downRef.current = null;
    if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) >= 6) return;
    if (overSignRef.current?.(e.clientX, e.clientY)) enter();
  };

  return (
    <div
      className="fixed inset-0 overflow-hidden bg-black overscroll-none touch-none"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
    >
      <div className="absolute inset-0">
        <StuckholmGlobe scrollProgress={0} onEnter={enter} transparentSky zoomRef={zoomRef} extraHoverRef={overSignRef} crownTopRef={crownTopRef} />
      </div>
      <EnterSign signRef={signRef} crownTopRef={crownTopRef} onEnter={enter} />
      <ZoomSlider valueRef={zoomRef} />
    </div>
  );
}
