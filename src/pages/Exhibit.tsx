import { CURRENT_EXHIBITION } from "@/lib/exhibitions";
import { ExhibitionInfo, ExhibitionRoom } from "@/components/ExhibitionRoom";

// The Exhibit page, opened from the "Exhibit" sign in the shop header: the
// virtual exhibition on view now (src/lib/exhibitions.ts). Under the castle
// header: the room, a stretch of black, then the works and the show's text.
export function Exhibit() {
  const show = CURRENT_EXHIBITION;
  return (
    <div className="w-full" style={{ background: show.pageBackground }}>
      <ExhibitionRoom show={show} />
      <div className="w-full h-[150vh]" style={{ background: show.pageBackground }} />
      <ExhibitionInfo show={show} />
    </div>
  );
}
