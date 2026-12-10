// Builds the React site as a Shopify theme bundle and puts it in assets/.
// Run with: npm run build:theme
import { execSync } from "node:child_process";
import { copyFileSync, mkdirSync, rmSync, readdirSync } from "node:fs";
import path from "node:path";

// The globe model is served from GitHub through jsDelivr, because theme
// assets cannot hold a .glb file. The repo must stay public and the file on main.
// THEME_GLOBE_URL lets a build point at a specific commit's model file, so a
// theme can ship a new globe before that file is merged into main.
const GLOBE_URL =
  process.env.THEME_GLOBE_URL ||
  "https://raw.githubusercontent.com/Jullan118/Stuckholm/consume-nav/public/models/globe-letters.glb";

// The crown on the home page, served the same way as the globe. From the
// consume-nav branch: the live Shopify theme follows that branch, and the
// file must exist wherever the theme looks for it.
const CROWN_URL =
  process.env.THEME_CROWN_URL ||
  "https://raw.githubusercontent.com/Jullan118/Stuckholm/consume-nav/public/models/crown-small-10dec.glb";

// The detailed crown with its own text, on the home page.
const CROWN_DETAIL_URL =
  process.env.THEME_CROWN_DETAIL_URL ||
  "https://raw.githubusercontent.com/Jullan118/Stuckholm/consume-nav/public/models/crown-10dec.glb";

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
    VITE_BLOB_MODEL_URL: GLOBE_URL,
    VITE_CROWN_MODEL_URL: CROWN_URL,
    VITE_CROWN_DETAIL_MODEL_URL: CROWN_DETAIL_URL,
    VITE_ERIK_MODEL_URL: ERIK_URL,
    VITE_EXHIBIT_BASE: EXHIBIT_BASE,
  },
});

mkdirSync("assets", { recursive: true });
copyFileSync("theme-build/stuckholm-app.js", "assets/stuckholm-app.js");

// Favicons come from public/ so there is one source of truth.
for (const file of ["favicon.ico", "favicon-16x16.png", "favicon-32x32.png", "apple-touch-icon.png"]) {
  copyFileSync(path.join("public", file), path.join("assets", file));
}

rmSync("theme-build", { recursive: true, force: true });
console.log("Theme bundle written to assets/stuckholm-app.js");
