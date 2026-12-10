// The shop menu shown in the header (see SiteHeader).
// Each `handle` is the Shopify collection handle (the URL name). Check that
// each handle matches its collection in Shopify exactly (Shopify makes a
// handle from the title: lowercase, spaces become hyphens, unless changed).
// Clicking a category opens /collections/<handle> and shows its
// sub-categories under it in the menu.
export type SubCategory = {
  label: string;
  handle: string;
  // Optional fixed place in the header's stone wall: [course, stone], both
  // counted from 0 (course 0 = top row, stone 0 = far left). Without it the
  // names fill the wall in order (see HouseHeader).
  stone?: [number, number];
};

export type Category = {
  label: string;
  handle: string;
  children?: SubCategory[];
  // Phones: how many sub-categories go on the first row (the rest on the
  // next). Without it they simply wrap.
  phoneFirstRow?: number;
};

export const CONSUME_HANDLE = "all"; // Shopify's built-in "all products" collection

// The 1st hand collection in Shopify. The home page opens it, and
// /collections/all and the old /collections/apparel redirect here (App.tsx).
export const FIRSTHAND_HANDLE = "1sthand";

export const CATEGORIES: Category[] = [
  {
    // 1st hand (once called Apparel / Collections).
    label: "Collections",
    handle: FIRSTHAND_HANDLE,
    children: [
      // "All" is the 1st hand collection itself.
      { label: "All", handle: FIRSTHAND_HANDLE },
      { label: "Descartes", handle: "descartes" },
      { label: "Stuckholm", handle: "stuckholm" },
      { label: "Stuck Royale", handle: "stuck-royale" },
    ],
  },
  {
    label: "Artwork",
    handle: "artwork",
    children: [
      // "All" is the artwork collection itself.
      { label: "All", handle: "artwork" },
      // Renamed in Shopify to Aquam3ss (10 Dec); its handle is still "wickedproblems".
      { label: "Aquam3ss", handle: "wickedproblems" },
    ],
  },
  {
    label: "2ndhand",
    handle: "2nd-all", // /collections/2ndhand redirects here (App.tsx)
    // Phones: All, Tops, Bottoms, Dresses, Accessories, The rest on row 1,
    // the other four on row 2 (Julia, 10 Dec).
    phoneFirstRow: 6,
    children: [
      // Placed stone by stone after Julia's sketch of 10 Dec. The wall has
      // 8 stones per course; stones 4–5 stay empty, and the first stone of
      // the second course holds the Filter menu. Handles are the Shopify
      // collections' own (the "2nd …" collections). The list order is also
      // the order on phones.
      { label: "All", handle: "2nd-all", stone: [0, 0] },
      { label: "Tops", handle: "2ndhand-tops", stone: [0, 1] },
      { label: "Bottoms", handle: "2ndhand-bottoms", stone: [1, 1] },
      { label: "Dresses", handle: "2nd-dresses", stone: [0, 2] },
      { label: "Accessories", handle: "2nd-accessories", stone: [1, 2] },
      { label: "The rest", handle: "the-rest", stone: [0, 3] },
      { label: "1st Class", handle: "2nd-1st-class", stone: [0, 6] },
      { label: "< 299 :-", handle: "2nd-299", stone: [1, 6] },
      { label: "Cashmere Corner", handle: "2ndhand-cashmere-corner", stone: [0, 7] },
      { label: "Winter’s coming", handle: "2nd-winters-coming", stone: [1, 7] },
    ],
  },
];
