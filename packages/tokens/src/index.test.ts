import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { brandTokens, radii, spacing, tokensCss, touchTargetPx, typeRoles } from "./index";

function luminance(hex: string): number {
  const channels = [1, 3, 5].map((index) => {
    const channel = Number.parseInt(hex.slice(index, index + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return (
    0.2126 * (channels[0] as number) +
    0.7152 * (channels[1] as number) +
    0.0722 * (channels[2] as number)
  );
}

function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe.each(Object.entries(brandTokens))("%s token", (_key, token) => {
  it("has a name, a hex and a cssVar", () => {
    expect(token.name.trim().length).toBeGreaterThan(0);
    expect(token.hex).toMatch(/^#[0-9A-F]{6}$/i);
    expect(token.cssVar).toMatch(/^--[a-z0-9-]+$/);
    expect(["light", "dark"]).toContain(token.theme);
  });
});

describe("palette flags and usage", () => {
  it("flags gold as never body text and documents its low contrast", () => {
    expect(brandTokens.gold.bodyText).toBe(false);
    expect(brandTokens.gold.usage.toLowerCase()).toContain("never body text");
    expect(brandTokens.gold.usage).toContain("2.6:1");
  });

  it("keeps the text-safe golds available for their surfaces", () => {
    expect(brandTokens.goldInk.bodyText).toBe(true);
    expect(brandTokens.goldOnForest.bodyText).toBe(true);
  });
});

describe("WCAG contrast", () => {
  it("forest and ivory meet AA for body text", () => {
    expect(contrastRatio(brandTokens.forest.hex, brandTokens.ivory.hex)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("documents gold on ivory below 2.7:1, which is why it is never body text", () => {
    const ratio = contrastRatio(brandTokens.gold.hex, brandTokens.ivory.hex);
    expect(ratio).toBeLessThan(2.7);
    expect(ratio).toBeGreaterThan(2.4);
    expect(brandTokens.gold.bodyText).toBe(false);
  });

  it("gold on forest reads on forest", () => {
    expect(
      contrastRatio(brandTokens.goldOnForest.hex, brandTokens.forest.hex),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("gold ink on ivory meets AA for body text", () => {
    expect(contrastRatio(brandTokens.goldInk.hex, brandTokens.ivory.hex)).toBeGreaterThanOrEqual(
      4.5,
    );
  });

  it("muted green on forest meets AA for body text", () => {
    expect(
      contrastRatio(brandTokens.mutedGreen.hex, brandTokens.forest.hex),
    ).toBeGreaterThanOrEqual(4.5);
  });

  it("ink and ink-muted on ivory meet AA for body text", () => {
    expect(contrastRatio(brandTokens.ink.hex, brandTokens.ivory.hex)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(brandTokens.inkMuted.hex, brandTokens.ivory.hex)).toBeGreaterThanOrEqual(
      4.5,
    );
  });
});

describe("type roles", () => {
  it("assigns the official families and case rules", () => {
    expect(typeRoles.display.family).toBe("Bebas Neue");
    expect(typeRoles.display.textCase).toBe("uppercase");
    expect(typeRoles.display.transform).toBe("uppercase");
    expect(typeRoles.event.family).toBe("Cormorant Garamond");
    expect(typeRoles.event.textCase).toBe("sentence");
    expect(typeRoles.event.transform).toBe("none");
    expect(typeRoles.body.family).toBe("Geist");
    expect(typeRoles.title.family).toBe("Manrope");
  });
});

describe("scale", () => {
  it("keeps card radii inside the 16-22 px band", () => {
    expect(radii.cardMin).toBe(16);
    expect(radii.cardMax).toBe(22);
    expect(radii.card).toBeGreaterThanOrEqual(radii.cardMin);
    expect(radii.card).toBeLessThanOrEqual(radii.cardMax);
  });

  it("uses a 44 px minimum touch target", () => {
    expect(touchTargetPx).toBe(44);
  });

  it("exposes an 8 px-based spacing scale", () => {
    expect(spacing[1]).toBe(4);
    expect(spacing[4]).toBe(16);
    expect(spacing[8]).toBe(32);
    expect(spacing[16]).toBe(64);
  });
});

describe("tokensCss()", () => {
  const css = tokensCss();

  it("emits every light token as a custom property", () => {
    for (const token of Object.values(brandTokens)) {
      if (token.theme !== "light") continue;
      expect(css).toContain(`${token.cssVar}: ${token.hex.toLowerCase()};`);
    }
  });

  it("emits charcoal as the dark theme's --surface", () => {
    expect(css).toContain(':root[data-theme="dark"] {');
    expect(css).toContain(`--surface: ${brandTokens.charcoal.hex.toLowerCase()};`);
    expect(css).toContain("@media (prefers-color-scheme: dark)");
  });

  it("emits the type, radius, spacing and touch-target properties", () => {
    expect(css).toContain('--font-display: "Bebas Neue", "Oswald", Impact, sans-serif;');
    expect(css).toContain("--radius-card: 18px;");
    expect(css).toContain("--space-4: 16px;");
    expect(css).toContain("--touch-target: 44px;");
  });
});

describe("tokens.css artifact", () => {
  it("matches tokensCss() so the CSS and TypeScript sources cannot drift", () => {
    const file = readFileSync(new URL("../tokens.css", import.meta.url), "utf8").replace(
      /\r\n/g,
      "\n",
    );
    expect(file.trim()).toBe(tokensCss().trim());
  });
});

describe("parity with src/app/globals.css", () => {
  const globalsCss = readFileSync(
    new URL("../../../src/app/globals.css", import.meta.url),
    "utf8",
  ).replace(/\r\n/g, "\n");

  function declarations(selector: string): Record<string, string> {
    const start = globalsCss.indexOf(`${selector} {`);
    if (start === -1) throw new Error(`No rule for ${selector}`);
    const body = globalsCss.slice(start, globalsCss.indexOf("}", start));
    const out: Record<string, string> = {};
    for (const match of body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})\s*;/g)) {
      out[match[1] as string] = (match[2] as string).toUpperCase();
    }
    return out;
  }

  const root = declarations(":root");
  const dark = declarations(':root[data-theme="dark"]');

  it.each([
    ["forest", "--forest"],
    ["gold", "--gold"],
    ["goldOnForest", "--gold-on-forest"],
    ["goldInk", "--gold-ink"],
    ["ivory", "--surface"],
    ["mutedGreen", "--on-forest-quiet"],
    ["ink", "--ink"],
    ["inkMuted", "--ink-muted"],
    ["goldSoft", "--gold-soft"],
  ] as const)("%s matches :root %s", (key, cssVar) => {
    const token = brandTokens[key];
    expect(token.cssVar).toBe(cssVar);
    expect(root[cssVar.slice(2)]).toBe(token.hex.toUpperCase());
  });

  it("matches charcoal against the dark theme's --surface", () => {
    expect(brandTokens.charcoal.cssVar).toBe("--surface");
    expect(dark.surface).toBe(brandTokens.charcoal.hex.toUpperCase());
  });
});
