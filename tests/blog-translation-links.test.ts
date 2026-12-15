import { describe, expect, it } from "vitest";
import { page } from "./support/built-site";

const languageLink = (slug: string) => page(`/blog/${slug}/`).querySelector("[data-translation-link]");
const alternates = (slug: string) => page(`/blog/${slug}/`).querySelectorAll('link[rel="alternate"][hreflang]');

const thisPost = (slug: string) => page(`/blog/${slug}/`).querySelector(".translation .this .title");

describe("post language link", () => {
  it("links the English post to its Korean translation", () => {
    expect(languageLink("http-verbs")?.getAttribute("href")).toBe("/blog/http-verbs-ko/");
  });

  it("links the Korean post to its English translation", () => {
    expect(languageLink("http-verbs-ko")?.getAttribute("href")).toBe("/blog/http-verbs/");
  });

  // A non-breaking space keeps the arrow on the same line as the title's last word.
  it("never leaves the arrow alone on a line", () => {
    expect(languageLink("http-verbs")?.text.trim()).toMatch(/\S\u00a0→$/);
  });

  // Google's localized-page guidance: every page in the group lists the whole
  // group, itself included, so both pages carry the same map.
  it.each(["http-verbs", "http-verbs-ko"])("declares both languages, itself included, as alternates on %s, on the canonical origin", (slug) => {
    const map = alternates(slug).map((link) => [link.getAttribute("hreflang"), link.getAttribute("href")]);
    expect(map).toEqual([
      ["en", "https://jakeryu.com/blog/http-verbs/"],
      ["ko", "https://jakeryu.com/blog/http-verbs-ko/"],
    ]);
  });

  it("gives untranslated posts no language link", () => {
    expect(languageLink("hello-en")).toBeNull();
    expect(languageLink("korean-only")).toBeNull();
  });

  it("gives untranslated posts no alternate metadata", () => {
    expect(alternates("hello-en")).toHaveLength(0);
    expect(alternates("korean-only")).toHaveLength(0);
  });

  it("shows the English post's title in the «this post» node", () => {
    expect(thisPost("http-verbs")?.textContent?.trim()).toBe("HTTP verbs");
  });

  it("marks the «this post» title of the English post as English", () => {
    expect(thisPost("http-verbs")?.getAttribute("lang")).toBe("en");
  });

  it("shows the Korean post's title in the «this post» node", () => {
    expect(thisPost("http-verbs-ko")?.textContent?.trim()).toBe("HTTP 동사");
  });

  it("marks the «this post» title of the Korean post as Korean", () => {
    expect(thisPost("http-verbs-ko")?.getAttribute("lang")).toBe("ko");
  });
});
