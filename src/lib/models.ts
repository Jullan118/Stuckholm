// Fetches the crown models so that one failing server never leaves the page
// empty. In the Shopify theme the models lie next to the app itself, as text
// in script files (theme assets cannot be .glb; made by build-theme.mjs, and
// their addresses are given in layout/theme.liquid). If those fail, GitHub and
// then jsDelivr are tried, a few times over.
//
// GitHub alone was not enough: it turns visitors away (429) when many files
// have been fetched from the same network, and the crown was then missing.

type Parts = Record<string, string[]>;
declare global {
  interface Window {
    STUCKHOLM_MODELS?: Parts; // model name -> addresses of its script files
    __modelText?: Record<string, string>; // filled in by those files
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

function runScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    const timer = window.setTimeout(() => fail(), 45000);
    const fail = () => {
      window.clearTimeout(timer);
      el.remove();
      reject(new Error(`Could not load ${src}`));
    };
    el.src = src;
    el.async = true;
    el.onload = () => {
      window.clearTimeout(timer);
      el.remove();
      resolve();
    };
    el.onerror = fail;
    document.head.appendChild(el);
  });
}

async function fromTheme(name: string): Promise<ArrayBuffer> {
  const files = window.STUCKHOLM_MODELS?.[name];
  if (!files?.length) throw new Error("Not in the theme");
  await Promise.all(files.map(runScript));
  const store = window.__modelText ?? {};
  const pieces = files.map((_, i) => {
    const text = store[`${name}-${i}`];
    if (!text) throw new Error(`Part ${i} of ${name} is empty`);
    const binary = atob(text);
    const bytes = new Uint8Array(binary.length);
    for (let k = 0; k < binary.length; k++) bytes[k] = binary.charCodeAt(k);
    delete store[`${name}-${i}`];
    return bytes;
  });
  const all = new Uint8Array(pieces.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of pieces) {
    all.set(p, at);
    at += p.length;
  }
  return all.buffer;
}

async function fromUrl(url: string): Promise<ArrayBuffer> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} for ${url}`);
  return res.arrayBuffer();
}

const isGlb = (b: ArrayBuffer) => b.byteLength > 20 && new DataView(b).getUint32(0, true) === 0x46546c67;

async function load(name: string, url: string): Promise<string> {
  const mirror = url.replace(
    /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\//,
    "https://cdn.jsdelivr.net/gh/$1/$2@$3/"
  );
  const tries: (() => Promise<ArrayBuffer>)[] = [() => fromTheme(name), () => fromUrl(url)];
  if (mirror !== url) tries.push(() => fromUrl(mirror));
  let last: unknown;
  for (const pause of [0, 2000, 6000]) {
    await wait(pause);
    for (const attempt of tries) {
      try {
        const data = await attempt();
        if (!isGlb(data)) throw new Error(`Not a model: ${name}`);
        return URL.createObjectURL(new Blob([data], { type: "model/gltf-binary" }));
      } catch (error) {
        last = error;
      }
    }
  }
  throw last;
}

export type ModelSource = { name: string; url: string };
type Entry = { promise: Promise<void>; url?: string; error?: unknown };
const entries = new Map<string, Entry>();

export function preloadModel({ name, url }: ModelSource): Entry {
  let entry = entries.get(name);
  if (!entry) {
    const e: Entry = { promise: Promise.resolve() };
    e.promise = load(name, url).then(
      (u) => void (e.url = u),
      (error) => void (e.error = error)
    );
    entries.set(name, (entry = e));
  }
  return entry;
}

// The model's address in the browser's memory, for useGLTF. Waits (Suspense)
// while it is loading and throws if every way of fetching it has failed.
export function useModelUrl(source: ModelSource): string {
  const entry = preloadModel(source);
  if (entry.url) return entry.url;
  if (entry.error) throw entry.error;
  throw entry.promise;
}
