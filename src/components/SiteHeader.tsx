import { HouseHeader } from "@/components/HouseHeader";

// The header.
// Home page: no header at all, only the globe in space. The way in to the
// shop is clicking the globe (see StuckholmGlobe, "Enter" on hover).
// Every other page: the house on the grid, whose portals are the menu (see
// HouseHeader). The header is part of the page and scrolls away with it.
// pathname: the page shown (the list stays shown while a product panel is
// open over it).
export function SiteHeader({ pathname }: { pathname: string }) {
  // Home: the crown in space. Exhibit: straight into the black exhibition
  // room, with only a "back" link of its own (see Exhibit.tsx).
  if (pathname === "/" || pathname === "/exhibit") {
    return null;
  }

  return <HouseHeader pathname={pathname} />;
}
