import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// index.ts can't be imported here — its `*.svg` imports resolve to
// ImageMetadata only under Astro's Vite plugin — so these tests enforce the
// file-level invariants instead (tsc covers the types).

const root = import.meta.dirname;
const indexSource = readFileSync(join(root, "index.ts"), "utf8");
const relativeImports = Array.from(indexSource.matchAll(/from "(\.\/[^"]+)"/g), (m) => m[1]);

describe("index.ts asset imports", () => {
  it("imports at least one asset", () => {
    expect(relativeImports.length).toBeGreaterThan(0);
  });

  it.each(relativeImports)("%s resolves to a file", (specifier) => {
    expect(existsSync(join(root, specifier))).toBe(true);
  });

  it("references every file in assets/ (no orphans)", () => {
    const shipped = readdirSync(join(root, "assets")).map((f) => `./assets/${f}`);
    expect(relativeImports.toSorted()).toEqual(shipped.toSorted());
  });
});
