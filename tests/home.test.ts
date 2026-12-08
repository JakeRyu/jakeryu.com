import { describe, expect, it } from "vitest";
import { page } from "./support/built-site";

describe("home page", () => {
  it("shows the site name and a welcome line", () => {
    const home = page("/");
    expect(home.querySelector("h1")?.text.trim()).toBe("Jake Ryu");
    expect(home.querySelector(".hero")?.text).toContain(
      "Hi, I'm Jake, a hands-on software architect. Welcome, and have a look around.",
    );
  });

  // The welcome line is for visitors on the page; search results keep the slogan.
  it("keeps the slogan out of the hero but in the description", () => {
    const home = page("/");
    expect(home.querySelector(".hero")?.text).not.toContain("Design with Depth, Build with Intent");
    expect(home.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      "Jake Ryu: Design with Depth, Build with Intent",
    );
  });
});
