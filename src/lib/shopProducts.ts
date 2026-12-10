// Products from Shopify, in the shape the shop pages use.
//
// How products are sorted in Shopify (set in the Shopify admin, as tags):
//   "trash"          → a secondhand piece, shown on /trash
//   anything else    → a new piece, shown on /in-stock
//   "scale:-2" … "scale:2" → feminine (-2) … masculine (2) for the Trash filter
//   "brand:X", "colour:X", "condition:X" → shown on the product page
//   "sale:X"         → text of the black sale label on the picture, e.g.
//                      "sale:90 % until 2027" (without it the label reads
//                      "<percent> % until 2027", see SALE_UNTIL)
// A sale is switched on by giving the product a "Compare-at price" in Shopify
// that is higher than its price: the old price is then shown struck through
// in red, with the sale price in red under it.
// The vendor field is the seller name for Trash pieces.
import * as React from "react";
import {
  fetchAllProducts,
  fetchCollectionProducts,
  fetchProductByHandle,
  type ShopifyProduct,
} from "@/lib/shopify";
import { DEFAULT_VARIANT_TITLE, formatMoney, type CommerceProduct, type Money } from "@/lib/commerce";
import { GENDER_SCALE_MAX, GENDER_SCALE_MIN } from "@/lib/garments";

// A size guide as the page shows it: a table (first row = headings), an
// optional note under it and an optional drawing.
export type SizeGuideData = { rows: string[][]; note: string | null; drawing: string | null };

// The table is typed in Shopify as plain text, one row per line, cells
// separated by tabs (pasted from a spreadsheet), "|", ";" or ",".
function parseSizeGuide(
  ref: NonNullable<NonNullable<ShopifyProduct["sizeGuide"]>["reference"]> | null
): SizeGuideData | null {
  if (!ref) return null;
  const lines = (ref.table?.value ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const sep = ["\t", "|", ";", ","].find((s) => lines[0]?.includes(s));
  const rows = lines.map((l) => (sep ? l.split(sep) : [l]).map((c) => c.trim()));
  const note = ref.note?.value?.trim() || null;
  const drawing = ref.drawing?.reference?.image?.url ?? null;
  if (!rows.length && !note && !drawing) return null;
  return { rows, note, drawing };
}

// The product text as Julia wrote it in Shopify, one line per paragraph,
// with her blank lines kept (an empty paragraph becomes an empty line), so
// the product page can show it with whitespace-pre-line. Text only: no
// formatting or links from the HTML are used.
export function descriptionText(html: string | null | undefined): string | null {
  if (!html || typeof DOMParser === "undefined") return null;
  const marked = html
    // Line breaks in the HTML source between tags are not text (Shopify
    // puts one between paragraphs); only the paragraphs themselves count.
    .replace(/\r?\n/g, "")
    // An empty paragraph (Shopify writes <p><br></p> or <p>&nbsp;</p>) is a blank line.
    .replace(/<p[^>]*>(\s|&nbsp;|<br\s*\/?>)*<\/p>/gi, "\u0000")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6])>/gi, "\n")
    .replace(/<li[^>]*>/gi, "• ");
  const text = new DOMParser().parseFromString(marked, "text/html").body.textContent ?? "";
  const out = text
    .replace(/\u00a0/g, " ")
    .replace(/\u0000/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/g, "").replace(/^[ \t]+/g, ""))
    .join("\n")
    .replace(/^\n+|\n+$/g, "");
  return out || null;
}

export type ShopProduct = CommerceProduct & {
  variantImages: Record<string, string>; // variant id -> image url
  description: string;
  vendor: string;
  images: string[];
  isTrash: boolean;
  genderScale: number | null;
  brand: string | null;
  colour: string | null;
  condition: string | null;
  priceText: string; // lowest variant price, formatted ("350 kr")
  compareAtText: string | null; // the old price when on sale ("3800 kr"), else null
  saleLabel: string | null; // text of the sale label on the picture, else null
  minPrice: number | null; // lowest variant price, for sorting
  sizeGuide: SizeGuideData | null;
  createdAt: number; // when the product was created in Shopify (ms), for sorting
};

// Added after the percentage on the sale label ("90 % until 2027") when the
// product has no "sale:..." tag. Change it here when the sale period changes.
const SALE_UNTIL = "until 2027";

function tagValue(tags: string[], key: string): string | null {
  const prefix = `${key}:`;
  const tag = tags.find((t) => t.toLowerCase().startsWith(prefix));
  return tag ? tag.slice(prefix.length).trim() || null : null;
}

function toMoney(price: { amount: string; currencyCode: string } | null): Money | null {
  if (!price) return null;
  const amount = Number(price.amount);
  return Number.isNaN(amount) ? null : { amount, currencyCode: price.currencyCode };
}

function genderScaleFrom(tags: string[]): number | null {
  const raw = tagValue(tags, "scale");
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= GENDER_SCALE_MIN && n <= GENDER_SCALE_MAX ? n : null;
}

export function productFromShopify(p: ShopifyProduct): ShopProduct {
  const isTrash = p.tags.some((t) => t.toLowerCase() === "trash");
  const variants = p.variants.nodes.map((v) => ({
    id: v.id,
    title: v.title,
    selectedOptions: v.selectedOptions,
    availableForSale: v.availableForSale,
    // The token has no access to stock counts, so no limit is shown.
    quantityAvailable: null,
    price: toMoney(v.price),
  }));
  const images = p.images.nodes.map((n) => n.url);
  const image = p.featuredImage?.url ?? images[0] ?? "";
  const prices = variants
    .map((v) => v.price)
    .filter((m): m is Money => m !== null)
    .sort((a, b) => a.amount - b.amount);

  // On sale when the cheapest variant has a higher compare-at price.
  const cheapest = p.variants.nodes
    .filter((v) => toMoney(v.price))
    .sort((a, b) => Number(a.price.amount) - Number(b.price.amount))[0];
  const compareAt = cheapest ? toMoney(cheapest.compareAtPrice) : null;
  const onSale = !!(compareAt && prices[0] && compareAt.amount > prices[0].amount);
  const saleTag = tagValue(p.tags, "sale");
  const saleLabel = onSale
    ? saleTag ??
      `${Math.round((1 - prices[0]!.amount / compareAt!.amount) * 100)} % ${SALE_UNTIL}`.trim()
    : null;

  return {
    id: p.id,
    handle: p.handle,
    title: p.title,
    href: `${isTrash ? "/trash" : "/in-stock"}/${p.handle}`,
    image,
    // Shopify's placeholder option ("Title: Default Title") isn't a real choice.
    options: p.options
      .filter((o) => o.name !== "Title")
      .map((o) => ({ name: o.name, values: o.values })),
    variantImages: Object.fromEntries(
      p.variants.nodes.flatMap((v) => (v.image?.url ? [[v.id, v.image.url]] : []))
    ),
    variants: variants.length
      ? variants
      : [
          {
            id: p.id,
            title: DEFAULT_VARIANT_TITLE,
            selectedOptions: [],
            availableForSale: false,
            quantityAvailable: null,
            price: null,
          },
        ],
    description: descriptionText(p.descriptionHtml) ?? p.description,
    vendor: p.vendor,
    minPrice: prices[0]?.amount ?? null,
    sizeGuide: parseSizeGuide(p.sizeGuide?.reference ?? null),
    createdAt: Date.parse(p.createdAt) || 0,
    images: images.length ? images : [image].filter(Boolean),
    isTrash,
    genderScale: genderScaleFrom(p.tags),
    brand: tagValue(p.tags, "brand"),
    colour: tagValue(p.tags, "colour"),
    condition: tagValue(p.tags, "condition"),
    priceText: prices[0] ? formatMoney(prices[0]) : "",
    compareAtText: onSale ? formatMoney(compareAt!) : null,
    saleLabel,
  };
}

// One request per page load, shared by the listing pages.
let productsPromise: Promise<ShopProduct[]> | null = null;

function loadProducts(): Promise<ShopProduct[]> {
  if (!productsPromise) {
    productsPromise = fetchAllProducts()
      .then((list) => list.map(productFromShopify))
      .catch((err) => {
        productsPromise = null; // let the next visit try again
        throw err;
      });
  }
  return productsPromise;
}

export type LoadState<T> =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; data: T };

// All products of one kind: "trash" for secondhand, "in-stock" for new,
// "all" for both together.
export function useShopProducts(kind: "trash" | "in-stock" | "all"): LoadState<ShopProduct[]> {
  const [state, setState] = React.useState<LoadState<ShopProduct[]>>({ status: "loading" });

  React.useEffect(() => {
    let cancelled = false;
    loadProducts()
      .then((all) => {
        if (!cancelled) {
          setState({
            status: "ready",
            data: kind === "all" ? all : all.filter((p) => p.isTrash === (kind === "trash")),
          });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [kind]);

  return state;
}

// One product by its handle (the URL slug). `null` data = not found.
export function useShopProduct(handle: string | undefined): LoadState<ShopProduct | null> {
  const [state, setState] = React.useState<LoadState<ShopProduct | null>>({ status: "loading" });

  React.useEffect(() => {
    if (!handle) return;
    let cancelled = false;
    setState({ status: "loading" });
    fetchProductByHandle(handle)
      .then((p) => {
        if (!cancelled) setState({ status: "ready", data: p ? productFromShopify(p) : null });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  return state;
}

// Products of one Shopify collection, by handle. Unknown handle = empty list.
export function useCollectionProducts(handle: string): LoadState<ShopProduct[]> {
  const [state, setState] = React.useState<LoadState<ShopProduct[]>>({ status: "loading" });

  React.useEffect(() => {
    let cancelled = false;
    setState({ status: "loading" });
    fetchCollectionProducts(handle)
      .then((list) => {
        if (!cancelled) {
          setState({ status: "ready", data: (list ?? []).map(productFromShopify) });
        }
      })
      .catch(() => {
        if (!cancelled) setState({ status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [handle]);

  return state;
}
