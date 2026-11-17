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

describe("slop.css", () => {
  const css = readFileSync(join(root, "slop.css"), "utf8");

  // The palette mirrors the slop-university-brand typst package: primary is
  // the lockup gold. If this changes, the typst package must change with it.
  it("declares the brand tokens", () => {
    expect(css).toMatch(/--at-primary:\s*#b97d1c/);
    expect(css).toMatch(/--at-secondary:\s*#8a5c13/);
    expect(css).toMatch(/--at-tertiary:\s*#6b6154/);
    expect(css).toMatch(/--at-logo-offset-x:/);
  });
});

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

function parsePackageJson(text: string): { exports: Record<string, string>; files: string[] } {
  const raw: unknown = JSON.parse(text);
  if (typeof raw !== "object" || raw === null) {
    throw new Error("package.json is not an object");
  }
  const exportsField: unknown = Reflect.get(raw, "exports");
  const files: unknown = Reflect.get(raw, "files");
  if (typeof exportsField !== "object" || exportsField === null) {
    throw new Error('package.json "exports" must be an object');
  }
  const targets = Object.entries(exportsField);
  for (const [key, target] of targets) {
    if (typeof target !== "string") {
      throw new Error(`package.json "exports[${key}]" must be a string`);
    }
  }
  if (!isStringArray(files)) {
    throw new Error('package.json "files" must be an array of strings');
  }
  return {
    exports: Object.fromEntries(targets.map(([k, v]) => [k, String(v)])),
    files,
  };
}

describe("package.json", () => {
  const pkg = parsePackageJson(readFileSync(join(root, "package.json"), "utf8"));

  it("export targets exist", () => {
    for (const target of Object.values(pkg.exports)) {
      const path = target.replace("/*", "");
      expect(existsSync(join(root, path)), `${target} missing`).toBe(true);
    }
  });

  it("files list ships the exports and the type shim", () => {
    for (const entry of ["index.ts", "types-shim.d.ts", "slop.css", "assets/"]) {
      expect(pkg.files).toContain(entry);
    }
  });
});
