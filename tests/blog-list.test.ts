import { describe, expect, it } from "vitest";
import { page } from "./support/built-site";

// The list entries linking to a post, found by the URL they point at.
function entries(slug: string) {
  return page("/blog/")
    .querySelectorAll("[data-entry]")
    .filter((e) => e.querySelector("a")?.getAttribute("href") === `/blog/${slug}/`);
}

describe("blog list", () => {
  it("shows a translated pair once, represented by the English post", () => {
    expect(entries("http-verbs")).toHaveLength(1);
    expect(entries("http-verbs-ko")).toHaveLength(0);
  });

  it("shows both languages on a translated pair", () => {
    expect(entries("http-verbs")[0].getAttribute("data-languages")).toBe("en ko");
    expect(entries("http-verbs")[0].text).toContain("en · ko · 2024-06-08");
  });

  it("shows an English-only post once with its one language", () => {
    expect(entries("hello-en")).toHaveLength(1);
    expect(entries("hello-en")[0].getAttribute("data-languages")).toBe("en");
  });

  it("shows a Korean-only post once with its one language", () => {
    expect(entries("korean-only")).toHaveLength(1);
    expect(entries("korean-only")[0].getAttribute("data-languages")).toBe("ko");
  });

  it("omits draft posts", () => {
    expect(entries("draft-post")).toHaveLength(0);
  });

  it("hides no entry in the static HTML, so it works without JavaScript", () => {
    expect(page("/blog/").querySelectorAll("[data-entry][hidden]")).toHaveLength(0);
  });

  it("offers All, English and 한국어 filters", () => {
    const labels = page("/blog/")
      .querySelectorAll("[data-filter]")
      .map((b) => b.text.trim());
    expect(labels).toEqual(["All", "English", "한국어"]);
  });
});

// On phones the rest of a row wraps under the request line, but the GET badge and
// its path stay together on it, as in the home Writing list.
describe("request line", () => {
  it.each(["/", "/blog/", "/blog/tags/", "/blog/tags/rest-api/"])("keeps the GET badge and the path together on %s", (path) => {
    const rows = page(path).querySelectorAll("li a").filter((a) => a.querySelector(".badge"));
    expect(rows.length, path).toBeGreaterThan(0);
    for (const row of rows) {
      const request = row.querySelector(".request");
      expect(request?.querySelector(".badge")?.text.trim(), path).toBe("GET");
      expect(request?.querySelector(".path")?.text, path).toMatch(/^\/blog\//);
    }
  });
});
