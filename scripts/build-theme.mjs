// Builds the React site as a Shopify theme bundle and puts it in assets/.
// Run with: npm run build:theme
import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";

// The models' addresses on GitHub: the backup if the theme's own copies (see
// below) can't be fetched. The repo must stay public.

// The crown on the home page. From the
// consume-nav branch: the live Shopify theme follows that branch, and the
// file must exist wherever the theme looks for it.
const CROWN_URL =
  process.env.THEME_CROWN_URL ||
  "https://raw.githubusercontent.com/Jullan118/Stuckholm/consume-nav/public/models/crown-small-26dec-v2.glb";

// The detailed crown with its own text, on the home page.
const CROWN_DETAIL_URL =
  process.env.THEME_CROWN_DETAIL_URL ||
  "https://raw.githubusercontent.com/Jullan118/Stuckholm/consume-nav/public/models/crown-26dec-v2.glb";

// S:t Erik (shown in the glitch), served the same way.
const ERIK_URL =
  process.env.THEME_ERIK_URL ||
  "https://raw.githubusercontent.com/Jullan118/Stuckholm/consume-nav/public/models/st-erik.glb";

// Exhibition pictures (public/exhibitions/<slug>/), served the same way:
// theme assets cannot hold folders of images.
const EXHIBIT_BASE =
  process.env.THEME_EXHIBIT_BASE ||
  "https://raw.githubusercontent.com/Jullan118/Stuckholm/consume-nav/public/exhibitions/";

execSync("npx vite build --config vite.theme.config.ts", {
  stdio: "inherit",
  env: {
    ...process.env,
    VITE_USE_HASH_ROUTER: "1",
    VITE_CROWN_MODEL_URL: CROWN_URL,
    VITE_CROWN_DETAIL_MODEL_URL: CROWN_DETAIL_URL,
    VITE_ERIK_MODEL_URL: ERIK_URL,
    VITE_EXHIBIT_BASE: EXHIBIT_BASE,
  },
});

mkdirSync("assets", { recursive: true });
copyFileSync("theme-build/stuckholm-app.js", "assets/stuckholm-app.js");

// The crowns also go into the theme itself, so the page doesn't depend on
// GitHub: as text (base64) in script files of about 1.6 MB each. See
// src/lib/models.ts, which puts them together again.
for (const f of readdirSync("assets")) if (/^model-.*\.js$/.test(f)) rmSync(path.join("assets", f));
const PART = 1_200_000; // bytes, a multiple of 3
const models = {};
for (const [name, url] of [["crown", CROWN_DETAIL_URL], ["crown-small", CROWN_URL]]) {
  const file = path.basename(url);
  const data = readFileSync(path.join("public/models", file));
  models[name] = [];
  for (let i = 0; i * PART < data.length; i++) {
    const out = `model-${file.replace(".glb", "")}-${i}.js`;
    const text = data.subarray(i * PART, (i + 1) * PART).toString("base64");
    writeFileSync(path.join("assets", out), `(window.__modelText=window.__modelText||{})["${name}-${i}"]="${text}";\n`);
    models[name].push(out);
  }
}
const list = Object.entries(models)
  .map(([name, files]) => `"${name}": [${files.map((f) => `"{{ '${f}' | asset_url }}"`).join(", ")}]`)
  .join(", ");
const layout = "layout/theme.liquid";
writeFileSync(
  layout,
  readFileSync(layout, "utf8").replace(/\/\*MODELS\*\/.*?\/\*MODELS\*\//, () => `/*MODELS*/{ ${list} }/*MODELS*/`)
);

// Favicons come from public/ so there is one source of truth.
for (const file of ["favicon.ico", "favicon-16x16.png", "favicon-32x32.png", "apple-touch-icon.png"]) {
  copyFileSync(path.join("public", file), path.join("assets", file));
}

rmSync("theme-build", { recursive: true, force: true });
console.log("Theme bundle written to assets/stuckholm-app.js");
