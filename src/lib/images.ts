// Shopify's image server scales a picture when the address has a width, so
// phones don't download pictures much bigger than they show.
export function sizedImage(url: string, width: number): string {
  if (!/^https:\/\/cdn\.shopify\.com\//.test(url)) return url;
  const u = new URL(url);
  u.searchParams.set("width", String(width));
  return u.toString();
}

const WIDTHS = [200, 360, 540, 800, 1200];

export function imageSrcSet(url: string): string | undefined {
  if (sizedImage(url, 1) === url) return undefined;
  return WIDTHS.map((w) => `${sizedImage(url, w)} ${w}w`).join(", ");
}
