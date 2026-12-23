import * as React from "react";
import { useNavigate } from "react-router-dom";
import { Safe3D } from "@/components/Safe3D";
import { StuckholmGlobe } from "@/components/StuckholmGlobe";
import { HomeCorners } from "@/components/HomeCorners";

// The home page is one locked screen out in space: the crown in the middle
// and a word in each corner (see HomeCorners). No scrolling. Clicking the
// crown or "Enter" goes straight to 1st hand.
export function Home() {
  const navigate = useNavigate();
  const enter = React.useCallback(() => navigate("/collections/1sthand"), [navigate]);
  // Zoom: 1 = zoomed in, 0 = normal, -1 = zoomed out.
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

  return (
    <div className="fixed inset-0 overflow-hidden bg-black overscroll-none touch-none">
      <div className="absolute inset-0">
        <Safe3D>
          <StuckholmGlobe scrollProgress={0} onEnter={enter} transparentSky zoomRef={zoomRef} />
        </Safe3D>
      </div>
      <HomeCorners zoomRef={zoomRef} onEnter={enter} />
    </div>
  );
}
