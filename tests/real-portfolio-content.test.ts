import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse, type HTMLElement } from "node-html-parser";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildSite } from "./support/build-site";

// Builds the real content (src/content) and checks the migrated portfolio data
// against facts stated independently of the YAML: the source portfolio's
// lib/data.ts. Blog posts are migrated separately, so nothing here asserts on
// them or on total page counts.
let outDir: string;
let home: HTMLElement;

beforeAll(() => {
  const build = buildSite(resolve(import.meta.dirname, "../src/content"));
  if (!build.ok) throw new Error(`Real content build failed:\n${build.output}`);
  outDir = build.outDir;
  home = parse(readFileSync(join(outDir, "index.html"), "utf8"));
}, 120_000);

afterAll(() => rmSync(outDir, { recursive: true, force: true }));

const section = (id: string) => home.querySelector(`#${id}`)?.text ?? "";
const detail = (node: string) => home.querySelector(`[data-diagram] [data-node="${node}"]`)?.text ?? "";

describe("real experience", () => {
  const roles = [
    ["Web Developer", "Seoul, South Korea", 2000],
    ["Application Architect", "Hyundai Motor UK", 2006],
    ["Software Developer", "ByBox (Homebased, UK)", 2017],
    ["Senior Platform Developer", "Moneybox (London, UK)", 2018],
    ["Senior Software Engineer", "Adserve (Homebased, UK)", 2020],
    ["Lead Developer", "Barnett Waddingham, now part of Howden (London, UK)", 2021],
  ] as const;

  it("has six roles on the timeline", () => {
    expect(home.querySelectorAll("#experience .segment")).toHaveLength(6);
  });

  it("starts the timeline in 2000", () => {
    expect(section("experience")).toContain("timeline 2000 → now");
  });

  it.each(roles)("lists %s at %s from %i", (title, organisation, start) => {
    expect(section("experience")).toContain(`${title}, ${organisation}`);
    expect(section("experience")).toContain(`${start} —`);
  });

  it("labels every role's start year on the axis, with no two labels on a row closer than 9%", () => {
    const ticks = home.querySelectorAll("#experience .axis .tick").map((tick) => ({
      text: tick.text.trim(),
      row: Number(tick.getAttribute("data-row") ?? 0),
      left: parseFloat(/left:\s*([\d.]+)%/.exec(tick.getAttribute("style") ?? "")?.[1] ?? "100"),
    }));
    expect(ticks.map((tick) => tick.text)).toEqual(expect.arrayContaining(roles.map(([, , start]) => String(start))));
    for (const row of [0, 1]) {
      const lefts = ticks.filter((tick) => tick.row === row).map((tick) => tick.left).sort((a, b) => a - b);
      lefts.slice(1).forEach((left, i) => expect(left - lefts[i]).toBeGreaterThanOrEqual(9));
    }
  });

  it("marks only the last role, Lead Developer, as current", () => {
    const current = home.querySelectorAll("#experience .segment[data-current]");
    expect(current).toHaveLength(1);
    expect(current[0].text.trim()).toBe("6");
  });

  it("gives every role a summary on its card", () => {
    const cards = home.querySelectorAll("#experience .legend li");
    expect(cards).toHaveLength(6);
    for (const card of cards) expect(card.querySelector(".summary")?.text.trim().length).toBeGreaterThan(20);
  });

  it("keeps a role's takeaway label and text", () => {
    expect(section("experience")).toContain("What this chapter is teaching me:");
    expect(section("experience")).toContain("the patience and precision needed to modernise legacy systems");
  });
});

describe("real projects", () => {
  it.each(["Pension Reporting", "Monthly Rule", "Feature Toggle Platform", "Team Retrospective Board", "Pension self-service", "Adserve Studio", "Moneybox App", "Pledge Service Integration"])(
    "lists %s",
    (title) => {
      expect(section("projects")).toContain(title);
    },
  );

  it("has one row per project", () => {
    expect(home.querySelectorAll("#projects tbody tr")).toHaveLength(8);
  });

  it("keeps a project's stack tags", () => {
    expect(section("projects")).toContain(".NET Framework 4.7.2 – .NET 8");
    expect(section("projects")).toContain("Azure Functions");
  });

  it("shows no project thumbnails (an open visual decision)", () => {
    expect(home.querySelectorAll("#projects img")).toHaveLength(0);
  });
});

describe("real skills", () => {
  it.each(["C#", "Clean Architecture", "TypeScript", "Cypress", "Context Engineering", "Microservices"])("lists %s", (skill) => {
    expect(section("skills")).toContain(skill);
  });

  it.each(["Architecture & Practices", "AI-Augmented Engineering", "Backend", "Data & Messaging", "Cloud & DevOps", "Frontend"])("has a %s group", (group) => {
    expect(section("skills")).toContain(group);
  });
});

describe("real publications and certifications", () => {
  it.each([
    ["Pro ASP.NET MVC 5 (Korean translation)", "2014"],
    ["ASP.NET REBOOT — ASP.NET Core series", "2015"],
    ["Award in Pension Essentials", "2024"],
    ["Microsoft Azure Developer Associate", "2022"],
    ["AWS Cloud Practitioner", "2021"],
  ])("lists %s from %s", (title, year) => {
    const card = home.querySelectorAll("#publications .card").find((c) => c.text.includes(title));
    expect(card?.text).toContain(year);
  });
});

describe("real diagram counts", () => {
  it("counts eight projects", () => {
    expect(detail("projects")).toContain("8 projects");
  });

  it("counts six roles since 2000", () => {
    expect(detail("experience")).toContain("6 roles since 2000");
  });

  it("counts two publications and three certifications", () => {
    expect(detail("publications")).toContain("2 publications");
    expect(detail("publications")).toContain("3 certs");
  });
});

describe("real About text", () => {
  it("is in the #about section, which the header link /#about points at", () => {
    expect(home.querySelector("#about")).not.toBeNull();
    expect(home.querySelector('a[href="/#about"]')).not.toBeNull();
  });

  // The hero already greets with "Hi, I'm Jake.", so the text starts with the career, not the name.
  it("opens with the career, not the name", () => {
    expect(section("about")).toContain("I’ve been building software for more than 25 years. I spent the first six in South Korea, then moved to the UK");
  });

  it("links Howden as the current employer", () => {
    expect(home.querySelector('#about a[href="https://www.howdengroup.com"]')?.text.trim()).toBe("Howden");
  });

  it("calls Jake a software developer at Howden, not a Lead Developer", () => {
    expect(section("about")).toContain("Now I’m a software developer at Howden, working mostly in .NET and React");
    expect(section("about")).not.toContain("Lead Developer");
  });

  it("mentions Barnett Waddingham only as the firm that is now part of Howden", () => {
    const text = home.text.replace(/\s+/g, " ");
    expect(text.match(/Barnett Waddingham/g)).toHaveLength(text.match(/Barnett Waddingham, now part of Howden/g)?.length ?? -1);
  });

  it("says how long Jake has worked and for how long at Hyundai Motor UK", () => {
    expect(section("about")).toContain("more than 25 years");
    expect(section("about")).toContain("eleven years helping build systems for Hyundai Motor UK");
  });

  it("tells the AI story: architecture rules written for assistants, test-first work, and the study plan", () => {
    const about = section("about");
    expect(about).toContain("I write the architecture rules in the files they read, such as CLAUDE.md, and I work test-first");
    expect(about).toContain("The assistant’s job is then simple: make the failing test pass, in the right place");
    expect(about).toContain("six-month study plan on RAG, context engineering");
  });
});

describe("real About statement", () => {
  it("opens the section with a one-line claim above the text", () => {
    const statement = home.querySelector("#about .statement");
    expect(statement?.text).toBe("I design the architecture, and use AI to build to it.");
    const html = home.querySelector("#about")?.innerHTML ?? "";
    expect(html.indexOf('class="statement')).toBeLessThan(html.indexOf("data-profile"));
  });
});

describe("real About off-duty strip", () => {
  it("lists the non-coding interests as tags under the text, not as a paragraph", () => {
    const tags = home.querySelectorAll("#about [data-offline] li").map((li) => li.text.trim());
    expect(tags).toEqual([
      "Audiobooks on long walks",
      "Weekend projects",
      "Travelling with family",
      "Cameras",
      "Studying investing",
    ]);
    expect(home.querySelector("#about .prose")?.text).not.toContain("When I'm not coding");
  });
});

describe("real About profile card", () => {
  const entries = () =>
    Object.fromEntries(
      home.querySelectorAll("#about [data-profile] dl > div").map((row) => [row.querySelector("dt")?.text.trim(), row.querySelector("dd")?.text.trim()]),
    );

  it("shows the person's facts as a «person» card beside the text", () => {
    expect(home.querySelector("#about [data-profile]")?.text).toContain("«person»");
    expect(entries()).toMatchObject({ from: "South Korea", based_in: "UK", building_since: "2000", current: "Software Developer" });
  });

  // The experience timeline keeps the full history; the card names only the employer today.
  it("names Howden alone as the employer", () => {
    expect(entries().employer).toBe("Howden");
  });
});

describe("not migrated without consent", () => {
  it("ships neither the CV nor personal photos", () => {
    const files = readdirSync(outDir, { recursive: true, encoding: "utf8" });
    expect(files.filter((name) => /CV\.pdf|jake\.jpeg|jake-sketch|astronaut/.test(name))).toEqual([]);
  });
});

// Projects are shown without thumbnails, so their screenshots are not shipped:
// an unused screenshot would still be served at its hashed URL.
describe("real project screenshots", () => {
  it("are not in the build", () => {
    const screenshots = ["feature-flags", "monthly-rule", "retro-board", "moneybox-app", "adserve-studio", "pledge-service", "pension-self-service"];
    const files = readdirSync(join(outDir, "_astro"));
    expect(files.filter((file) => screenshots.some((name) => file.startsWith(`${name}.`)))).toEqual([]);
  });
});
