import { Link, useLocation, useNavigate } from "react-router-dom";
import { CURRENT_EXHIBITION } from "@/lib/exhibitions";
import { ExhibitionInfo, ExhibitionRoom } from "@/components/ExhibitionRoom";

// The Exhibit page, opened from the "Exhibit" sign in the shop header: the
// virtual exhibition on view now (src/lib/exhibitions.ts). No house and no
// footer: straight into the black room, a stretch of black, then the works
// and the show's text. "← back" (top left, like the original's "← aquam3ss")
// goes back out to the house: to the page you came from, or the castle page.
export function Exhibit() {
  const show = CURRENT_EXHIBITION;
  const navigate = useNavigate();
  const location = useLocation();
  const cameFromSite = location.key !== "default";
  return (
    <div className="w-full" style={{ background: show.pageBackground }}>
      <Link
        to="/collections/1sthand"
        onClick={(e) => {
          if (cameFromSite) {
            e.preventDefault();
            navigate(-1);
          }
        }}
        className="fixed top-6 left-8 z-30 no-underline lowercase hover:opacity-60 transition-opacity"
        style={{ color: show.titleColor, fontFamily: '"Cormorant Garamond", Georgia, serif', fontSize: 16, letterSpacing: "0.06em" }}
      >
        &larr; back
      </Link>
      <ExhibitionRoom show={show} />
      {/* Black between the room and the carousel (was 150vh, like the original). */}
      <div className="w-full h-[40vh]" style={{ background: show.pageBackground }} />
      <ExhibitionInfo show={show} />
    </div>
  );
}
