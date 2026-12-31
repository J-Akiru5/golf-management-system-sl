// Generates the TeeLine mobile launcher icon raster files from the official brand artwork.
//
// Sources (never redrawn here):
//   public/brand/teeline-app-icon-forest.svg  the official forest rounded-square app icon
//
// Outputs:
//   assets/images/icon.png                     1024x1024, opaque forest, official icon at full size
//   assets/images/android-icon-foreground.png  1024x1024, transparent, official icon at 68% inside the
//                                              Android adaptive-icon safe zone (background is forest)
//
// Run from anywhere in the workspace after `pnpm install`:
//   pnpm --filter @teeline/mobile assets:icons
//
// Chromium comes from the root Playwright dev dependency, the same way scripts/make-pwa-icons.mjs
// renders the PWA icons. The generated PNGs are committed, so no build step needs a browser.

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const require = createRequire(`${ROOT}/package.json`);
const { chromium } = require("@playwright/test");

const SOURCE = `${ROOT}public/brand/teeline-app-icon-forest.svg`;
const OUT = fileURLToPath(new URL("../assets/images", import.meta.url));
const FOREST = "#073D2E";

const svg = await readFile(SOURCE, "utf8");

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch();

/** A square screenshot of the official SVG on a forest field, optionally scaled and transparent. */
async function shoot({ size, file, scale = 1, transparent = false }) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  const side = Math.round(size * scale);
  await page.setContent(
    `<!doctype html><meta charset="utf-8">
     <style>
       html, body { margin: 0; height: 100%; background: ${transparent ? "transparent" : FOREST}; }
       body { display: grid; place-items: center; }
       svg { width: ${side}px; height: ${side}px; display: block; }
     </style>
     ${svg}`,
  );
  const png = await page.screenshot({ omitBackground: transparent });
  await writeFile(`${OUT}/${file}`, png);
  await page.close();
  return png.length;
}

const icons = [
  // Full-bleed opaque icon: the SVG's own forest rounded rect blends into the forest field, so the
  // store icon has no transparent corners (iOS rejects alpha in app icons).
  { size: 1024, file: "icon.png" },
  // Android adaptive foreground: transparent, mark kept inside the 66% safe zone.
  { size: 1024, file: "android-icon-foreground.png", scale: 0.68, transparent: true },
];

for (const icon of icons) {
  const bytes = await shoot(icon);
  console.log(`${icon.file}: ${bytes} bytes`);
}

await browser.close();
