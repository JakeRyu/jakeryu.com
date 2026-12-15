import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, inject, it } from "vitest";
import { site } from "../src/site";
import { Resvg } from "@resvg/resvg-js";
import { postImage } from "../src/lib/og-image";
import { page } from "./support/built-site";

// Every built page's URL path, derived from the output so the tests do not
// depend on which fixture posts exist.
function builtPaths(): string[] {
  return readdirSync(inject("outDir"), { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith("index.html"))
    .map((name) => `/${name.slice(0, -"index.html".length)}`);
}

const isPost = (path: string) => /^\/blog\/[^/]+\/$/.test(path) && path !== "/blog/tags/";
const postPaths = () => builtPaths().filter(isPost);
const otherPaths = () => builtPaths().filter((path) => !isPost(path));

function ogImage(path: string): string | undefined {
  return page(path).querySelector('meta[property="og:image"]')?.getAttribute("content");
}

// The built file behind an absolute og:image URL.
function imageFile(url: string): string {
  return join(inject("outDir"), new URL(url).pathname);
}

describe("post Open Graph images", () => {
  it("has a PNG file in the build for every published post, named by its og:image", () => {
    const posts = postPaths();
    expect(posts.length).toBeGreaterThan(1);
    for (const path of posts) {
      const url = ogImage(path);
      expect(url, path).toBeDefined();
      expect(existsSync(imageFile(url!)), `${path} -> ${url}`).toBe(true);
    }
  });

  it("is a 1200x630 PNG", () => {
    for (const path of postPaths()) {
      const bytes = readFileSync(imageFile(ogImage(path)!));
      expect([...bytes.subarray(0, 8)], path).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], path).toEqual([1200, 630]);
    }
  });
});

describe("og:image", () => {
  it("is an absolute URL on the canonical origin on every page", () => {
    for (const path of builtPaths()) {
      expect(ogImage(path), path).toMatch(new RegExp(`^${site.origin}/[^?#]+\\.png$`));
    }
  });

  it("is each post's own image, different for every post", () => {
    const urls = postPaths().map((path) => ogImage(path));
    expect(new Set(urls).size).toBe(urls.length);
    for (const path of postPaths()) {
      expect(ogImage(path), path).toContain(path.split("/")[2]);
    }
  });

  it("is one shared default image on every page that is not a post", () => {
    const urls = new Set(otherPaths().map((path) => ogImage(path)));
    expect(otherPaths().length).toBeGreaterThan(1);
    expect(urls.size).toBe(1);
    const [url] = urls;
    expect(existsSync(imageFile(url!))).toBe(true);
    expect(postPaths().map((path) => ogImage(path))).not.toContain(url);
  });

  it("is also the shared default on the 404 page", () => {
    expect(page("/404.html").querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe(ogImage("/"));
  });

  it("comes with the title, type and large-card tags, pointing at the same image", () => {
    for (const path of builtPaths()) {
      const meta = (selector: string) => page(path).querySelector(selector)?.getAttribute("content");
      expect(meta('meta[property="og:title"]'), path).toBeTruthy();
      expect(meta('meta[property="og:type"]'), path).toBe(isPost(path) ? "article" : "website");
      expect(meta('meta[name="twitter:card"]'), path).toBe("summary_large_image");
      expect(meta('meta[name="twitter:image"]'), path).toBe(ogImage(path));
    }
  });
});

describe("draft posts", () => {
  it("get no Open Graph image", () => {
    expect(existsSync(join(inject("outDir"), "og/draft-post.png"))).toBe(false);
    const images = readdirSync(join(inject("outDir"), "og"));
    expect(images.length).toBeGreaterThan(0);
    expect(images.some((name) => name.includes("draft"))).toBe(false);
  });
});

describe("Korean posts", () => {
  // The generator is handed Noto Sans KR only for Korean posts. Observable
  // fact: the built image is the title set with the Korean font, and it
  // differs from the same title set with the Latin-only Geist (which has no
  // Hangul glyphs, so it would render empty boxes).
  it("set the title in Noto Sans KR", async () => {
    const korean = postPaths().filter((path) => page(path).querySelector("html")?.getAttribute("lang") === "ko");
    expect(korean.length).toBeGreaterThan(0);
    for (const path of korean) {
      const title = page(path).querySelector("h1")!.text;
      const built = readFileSync(imageFile(ogImage(path)!));
      expect(built.equals(await postImage(title, "ko")), path).toBe(true);
      expect(built.equals(await postImage(title, "en")), path).toBe(false);
    }
  });
});

// WhatsApp and others show a small preview as a square cut from the middle of the
// image, so everything but the accent edge must sit inside the centred 630px square.
describe("Open Graph image layout", () => {
  const ground = [0xf3, 0xf5, 0xf7];
  const edge = 16;
  const square = { from: (1200 - 630) / 2, to: (1200 + 630) / 2 };

  // resvg draws a PNG embedded in an SVG, which gives its pixels without a PNG decoder.
  function pixels(png: Buffer) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><image href="data:image/png;base64,${png.toString("base64")}" width="1200" height="630"/></svg>`;
    const image = new Resvg(svg).render();
    // `pixels` copies the whole buffer on every read, so read it once.
    const rgba = image.pixels;
    return (x: number, y: number) => [...rgba.subarray((y * image.width + x) * 4, (y * image.width + x) * 4 + 3)];
  }
  const isGround = (rgb: number[]) => rgb.every((value, i) => value === ground[i]);

  function check(url: string) {
    const at = pixels(readFileSync(imageFile(url)));
    const outside: string[] = [];
    let inside = 0;
    for (let y = 0; y < 630; y += 3) {
      for (let x = edge; x < 1200; x += 3) {
        const ground = isGround(at(x, y));
        if (x >= square.from && x < square.to) inside += ground ? 0 : 1;
        else if (!ground && outside.length < 3) outside.push(`${x},${y}`);
      }
    }
    expect(outside, url).toEqual([]);
    expect(inside, url).toBeGreaterThan(0);
  }

  it("keeps the default image's text inside the centred square", () => {
    check(ogImage("/")!);
  });

  it("keeps every post image's text inside the centred square", () => {
    for (const path of postPaths()) check(ogImage(path)!);
  });

  // Text in the site palette makes well under a hundred colours, even antialiased;
  // a photograph makes thousands.
  it("shows Jake's photo in the default image, and in no post image", () => {
    const colours = (url: string) => {
      const at = pixels(readFileSync(imageFile(url)));
      const seen = new Set<string>();
      for (let y = 0; y < 630; y += 2) for (let x = edge; x < 1200; x += 2) seen.add(at(x, y).join());
      return seen.size;
    };
    expect(colours(ogImage("/")!)).toBeGreaterThan(2000);
    for (const path of postPaths()) expect(colours(ogImage(path)!), path).toBeLessThan(500);
  });

  // The photo, name and role sit together in the vertical middle, not pushed to
  // the top and bottom edges with an empty band between them.
  it("groups the default image's content in the vertical middle", () => {
    const at = pixels(readFileSync(imageFile(ogImage("/")!)));
    const rows: number[] = [];
    for (let y = 0; y < 630; y++) {
      for (let x = edge; x < 1200; x += 2) {
        if (!isGround(at(x, y))) {
          rows.push(y);
          break;
        }
      }
    }
    const top = rows[0];
    const bottom = 629 - rows[rows.length - 1];
    expect(top).toBeGreaterThan(100);
    expect(bottom).toBeGreaterThan(100);
    expect(Math.abs(top - bottom)).toBeLessThan(12);
  });
});
