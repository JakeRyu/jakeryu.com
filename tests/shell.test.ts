import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, inject, it } from "vitest";
import { fileExists, filesWithExtension, page } from "./support/built-site";

const pages = [
  ["home", "/"],
  ["404", "/404.html"],
] as const;

describe.each(pages)("site shell on the %s page", (_name, path) => {
  it("has a header whose logo links home", () => {
    expect(page(path).querySelector('header a[href="/"]')).not.toBeNull();
  });

  it.each([
    ["GitHub", "https://github.com/JakeRyu"],
    ["LinkedIn", "https://www.linkedin.com/in/jakeryu/"],
    ["Email", "mailto:jake@ecomcraft.co.uk"],
  ])("has a footer link to %s", (_label, href) => {
    expect(page(path).querySelector(`footer a[href="${href}"]`)).not.toBeNull();
  });

  it.each([
    ["GitHub", "https://github.com/JakeRyu"],
    ["LinkedIn", "https://www.linkedin.com/in/jakeryu/"],
  ])("opens the footer %s link in a new tab", (_label, href) => {
    const link = page(path).querySelector(`footer a[href="${href}"]`);
    expect(link?.getAttribute("target")).toBe("_blank");
    expect(link?.getAttribute("rel")).toBe("noopener");
  });

  it("opens the footer email link in the same tab", () => {
    expect(page(path).querySelector('footer a[href^="mailto:"]')?.hasAttribute("target")).toBe(false);
  });
});

describe("404 page", () => {
  it("links back home from its main content", () => {
    expect(page("/404.html").querySelector('main a[href="/"]')).not.toBeNull();
  });
});

describe.each(pages)("theme on the %s page", (_name, path) => {
  it("applies the stored theme from a blocking inline script in the head", () => {
    const blocking = page(path)
      .querySelectorAll("head script")
      .filter(
        (script) =>
          !script.getAttribute("src") &&
          !["module", "async", "defer"].some((name) => script.hasAttribute(name) || script.getAttribute("type") === name) &&
          script.text.includes("localStorage"),
      );
    expect(blocking).toHaveLength(1);
  });

  it("has a labelled theme toggle button in the header", () => {
    expect(page(path).querySelector('header button[aria-label="Toggle colour theme"]')).not.toBeNull();
  });
});

describe("view transitions", () => {
  it("are enabled between pages", () => {
    expect(page("/").querySelector('meta[name="astro-view-transitions-enabled"]')).not.toBeNull();
  });
});

describe.each(pages)("mobile menu on the %s page", (_name, path) => {
  it("has a labelled menu button that controls the main navigation", () => {
    const html = page(path);
    const button = html.querySelector("header button[popovertarget]");
    expect(button?.getAttribute("aria-label")).toBe("Open menu");
    const target = html.querySelector(`#${button?.getAttribute("popovertarget")}`);
    expect(target?.tagName).toBe("NAV");
    expect(target?.getAttribute("aria-label")).toBe("Main");
    expect(target?.hasAttribute("popover")).toBe(true);
  });
});

describe("fonts", () => {
  it("are self-hosted: no built page or stylesheet requests a third-party URL", () => {
    for (const html of pages.map(([, path]) => page(path))) {
      const external = html
        .querySelectorAll("link[href]:not([rel=canonical])")
        .filter((link) => /^(https?:)?\/\//.test(link.getAttribute("href") ?? ""));
      expect(external).toHaveLength(0);
    }
    for (const css of filesWithExtension(".css")) {
      expect(css).not.toMatch(/url\(\s*["']?(https?:)?\/\//);
    }
  });

  it.each(["Geist Variable", "Geist Mono Variable", "Noto Sans KR Variable"])(
    "serve %s from a built woff2 file",
    (family) => {
      const css = filesWithExtension(".css").join("\n");
      const faces = css.match(/@font-face\s*{[^}]*}/g) ?? [];
      const own = faces.filter((face) => face.includes(`font-family:${family}`) || face.includes(`font-family:"${family}"`) || face.includes(`font-family:'${family}'`));
      expect(own.length).toBeGreaterThan(0);
      expect(own.every((face) => /url\([^)]*\.woff2/.test(face))).toBe(true);
    },
  );
});

describe("typography and motion", () => {
  const css = () => filesWithExtension(".css").join("\n");

  it("keeps Korean words together with word-break: keep-all", () => {
    expect(css()).toMatch(/:lang\(ko\)[^{}]*{[^}]*word-break:\s*keep-all/);
  });

  it("disables animation and transitions under prefers-reduced-motion", () => {
    expect(css()).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)\s*{[^@]*animation:\s*none/);
  });

  // Markdown footnotes add an <h2 class="sr-only">Footnotes</h2> for screen readers;
  // without this rule it shows on screen next to the post's own heading.
  it("hides .sr-only text visually but keeps it for screen readers", () => {
    expect(css()).toMatch(/\.sr-only\s*{[^}]*position:\s*absolute[^}]*}/);
    expect(css()).toMatch(/\.sr-only\s*{[^}]*clip:\s*rect\(0,?\s*0,?\s*0,?\s*0\)[^}]*}/);
  });
});

describe.each(pages)("favicon on the %s page", (_name, path) => {
  it("declares an icon that exists in the build", () => {
    const href = page(path).querySelector('head link[rel="icon"]')?.getAttribute("href");
    expect(href).toBeTruthy();
    expect(fileExists(href!)).toBe(true);
  });

  // Safari does not draw SVG favicons in its tabs: it falls back to favicon.ico,
  // and shows a generic icon when there is none.
  it("declares a favicon.ico with 16, 32 and 48px images, for browsers without SVG favicons", () => {
    const link = page(path).querySelector('head link[rel="icon"][href="/favicon.ico"]');
    expect(link?.getAttribute("sizes")).toBe("32x32");
    const ico = readFileSync(join(inject("outDir"), "favicon.ico"));
    expect([...ico.subarray(0, 4)]).toEqual([0, 0, 1, 0]);
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16] || 256);
    expect(sizes.sort((a, b) => a - b)).toEqual([16, 32, 48]);
  });

  it("declares a 180px Apple touch icon", () => {
    expect(page(path).querySelector('head link[rel="apple-touch-icon"]')?.getAttribute("href")).toBe("/apple-touch-icon.png");
    const png = readFileSync(join(inject("outDir"), "apple-touch-icon.png"));
    expect([...png.subarray(1, 4)]).toEqual([0x50, 0x4e, 0x47]);
    expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([180, 180]);
  });
});
