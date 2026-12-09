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

  // A shared link shows the name as its title, so the description is the welcome line, not the name again.
  it("uses the welcome line as the description", () => {
    expect(page("/").querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      "Hi, I'm Jake, a hands-on software architect. Welcome, and have a look around.",
    );
  });
});
