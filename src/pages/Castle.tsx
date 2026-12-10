import cracksSvg from "@/assets/house6/cracks.svg?raw";

// The page between home and the shop (home: click the crown). Only the
// castle and its surroundings, from Julia's drawing: no portal open, no
// sub-categories in the wall and no products. The header (SiteHeader) draws
// the castle; this page adds the part of the drawing below the wall, where
// the cracks run on down.
export function Castle() {
  return (
    <div
      aria-hidden="true"
      className="grid-cracks hidden md:block relative w-full pointer-events-none"
      dangerouslySetInnerHTML={{ __html: cracksSvg }}
    />
  );
}
