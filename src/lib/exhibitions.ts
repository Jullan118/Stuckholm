// The virtual exhibitions on the Exhibit page (/exhibit, the "Exhibit" sign
// in the shop header). Everything that belongs to one show is here: who
// shows, the works and which wall each hangs on, the room's colours and
// light, and the text under the room. A new show is a new entry in
// EXHIBITIONS; CURRENT_EXHIBITION picks the one on view.
//
// Pictures go in public/exhibitions/<slug>/ (the same names as in `src`).
// The room itself is drawn by ExhibitionRoom.tsx from these settings.
//
// The first show, "The red forest", is Julia's virtual exhibition from
// aquam3ss.com/theredforest, moved here as it was (10 Dec 2026).

export type Wall = "left" | "back" | "right";

export type ExhibitionWork = {
  src: string; // file name in public/exhibitions/<slug>/
  aspect: number; // the real width / height of the work, so it hangs undistorted
  wall: Wall; // one work per wall
  title: string;
  artist: string;
  size: string;
  technique: string;
  year: string;
};

export type ExhibitionRoomLook = {
  background: string; // what shows if you look past the room (never, normally)
  wall: string;
  floor: string;
  ceiling: string;
  ambient: number; // overall light that keeps the room readable (0 = pitch black)
  fill: { color: string; intensity: number }; // one soft light from above-front
  spot: {
    color: string; // the light falling on each work
    intensity: number;
    distance: number; // how far the light reaches
    angle: number; // width of the light cone (radians)
    penumbra: number; // 0 = hard edge, 1 = soft edge
    decay: number;
  };
  frame: string; // the thin frame behind each work
  workHeight: number; // metres; each work's width follows its aspect
  workCentre: number; // metres from the floor to the middle of each work
};

export type ExhibitionTextLine = { text: string; punch?: boolean };

export type Exhibition = {
  slug: string;
  title: string; // big title over the room (bottom left) until you start moving
  titleColor: string;
  room: ExhibitionRoomLook;
  works: ExhibitionWork[];
  text: ExhibitionTextLine[]; // beside the carousel under the room; punch = bold upright line
  pageBackground: string;
  textColor: string;
};

const THE_RED_FOREST: Exhibition = {
  slug: "the-red-forest",
  title: "the red forest",
  titleColor: "#ff0000",
  room: {
    background: "#000000",
    wall: "#0e0e12",
    floor: "#0a0a0c",
    ceiling: "#070707",
    ambient: 0.22,
    fill: { color: "#aab4c0", intensity: 0.22 },
    spot: { color: "#fff2df", intensity: 26, distance: 11, angle: 0.5, penumbra: 0.65, decay: 1.3 },
    frame: "#1c1c1e",
    workHeight: 1.9,
    workCentre: 1.7,
  },
  works: [
    { src: "theredforest-1.jpg", aspect: 0.693, wall: "left", title: "Amoralism", artist: "Julia elsa", size: "70 × 100 cm", technique: "Acrylic on linen", year: "2026" },
    { src: "theredforest-2.jpg", aspect: 0.802, wall: "back", title: "Utopia", artist: "Julia elsa", size: "80 × 100 cm", technique: "Acrylic on linen", year: "2026" },
    { src: "theredforest-3.jpg", aspect: 0.81, wall: "right", title: "Guru", artist: "Julia elsa", size: "80 × 100 cm", technique: "Acrylic on linen", year: "2026" },
  ],
  text: [
    { text: "The forest.", punch: true },
    { text: "It grows, it dies, it takes over." },
    { text: "It is taken over." },
  ],
  pageBackground: "#08080a",
  textColor: "#d8d8d6",
};

export const EXHIBITIONS: Exhibition[] = [THE_RED_FOREST];

// The show on view now.
export const CURRENT_EXHIBITION = THE_RED_FOREST;

// Where the pictures are served from: the site's own /exhibitions/ folder,
// or (in the Shopify theme) the repository on GitHub, set by build-theme.
const EXHIBIT_BASE = (import.meta.env.VITE_EXHIBIT_BASE as string | undefined) || "/exhibitions/";
export function exhibitionImage(show: Exhibition, src: string) {
  return `${EXHIBIT_BASE}${show.slug}/${src}`;
}
