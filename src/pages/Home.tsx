import * as React from "react";
import { useNavigate } from "react-router-dom";
import { StuckholmGlobe } from "@/components/StuckholmGlobe";
import { BouncingHouse } from "@/components/BouncingHouse";

// The home page is one locked screen out in space: the crown in the middle
// and her house drifting around, bouncing off the edges. No scrolling.
// Clicking the crown or the house goes into the shop (/castle).
export function Home() {
  const navigate = useNavigate();
  const enter = React.useCallback(() => navigate("/castle"), [navigate]);

  // Lock the page while on home, so it can't be scrolled down.
  React.useEffect(() => {
    const root = document.documentElement;
    const prev = { html: root.style.overflow, body: document.body.style.overflow };
    root.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    root.classList.add("home-locked");
    return () => {
      root.style.overflow = prev.html;
      document.body.style.overflow = prev.body;
      root.classList.remove("home-locked");
    };
  }, []);

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#04050c] overscroll-none touch-none">
      <StuckholmGlobe scrollProgress={0} onEnter={enter} />
      <BouncingHouse onEnter={enter} />
    </div>
  );
}
