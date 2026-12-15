import { describe, expect, it } from "vitest";
import { page } from "./support/built-site";

describe("home page", () => {
  // The header and the diagram already carry the full name, so the heading greets instead of repeating it.
  it("greets with a heading and a welcome line", () => {
    const home = page("/");
    expect(home.querySelector("h1")?.text.trim()).toBe("Hi, I'm Jake.");
    expect(home.querySelector(".hero .welcome")?.text.trim()).toBe(
      "A hands-on software architect. Welcome, and have a look around.",
    );
  });

  // A shared link shows the name as its title, so the description is the welcome line, not the name again.
  it("uses the welcome line as the description", () => {
    expect(page("/").querySelector('meta[name="description"]')?.getAttribute("content")).toBe(
      "Hi, I'm Jake, a hands-on software architect. Welcome, and have a look around.",
    );
  });
});
