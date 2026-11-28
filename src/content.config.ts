import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

// Content lives in one folder per collection, e.g. <contentDir>/blog/<slug>/index.mdx.
// Tests point CONTENT_DIR at a fixture set so they never depend on real content.
const contentDir = process.env.CONTENT_DIR ?? "./src/content";

const blog = defineCollection({
  // The folder name is the slug.
  loader: glob({
    pattern: "*/index.mdx",
    base: `${contentDir}/blog`,
    generateId: ({ entry }) => entry.slice(0, entry.indexOf("/")),
  }),
  schema: z.object({
    title: z.string(),
    description: z.string().optional(),
    date: z.coerce.date(),
    tags: z.array(z.string()).default([]),
    language: z.enum(["en", "ko"]).default("en"),
    translationKey: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

// Portfolio data: one YAML file per entry (or per skill group). The file name is the id.
const yamlEntries = (collection: string) => glob({ pattern: "*.yaml", base: `${contentDir}/${collection}` });

// A role with no `end` is the current one and runs to the build year.
const experience = defineCollection({
  loader: yamlEntries("experience"),
  schema: z.object({
    title: z.string(),
    organisation: z.string(),
    chapter: z.string(),
    // One or two lines shown on the card; `description` is the full story behind "Read more".
    summary: z.string().optional(),
    description: z.string(),
    takeaway: z.object({ label: z.string(), text: z.string() }),
    start: z.number().int(),
    end: z.number().int().optional(),
  }),
});

// The About text: one Markdown entry, rendered in the home page's About section.
const about = defineCollection({
  loader: glob({ pattern: "*.md", base: `${contentDir}/about` }),
  // `statement` is the one-line claim above the text; `profile` fills the «person» card beside
  // it; `offline` is the strip of non-coding interests under the text; the Markdown body is the
  // text itself.
  schema: z.object({ statement: z.string().optional(), offline: z.array(z.string()).default([]), profile: z.array(z.object({ key: z.string(), value: z.string() })).default([]) }),
});

const projects = defineCollection({
  loader: yamlEntries("projects"),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      description: z.string(),
      role: z.string(),
      stack: z.array(z.string()).min(1),
      image: image().optional(),
    }),
});

const skills = defineCollection({
  loader: yamlEntries("skills"),
  schema: z.object({
    group: z.string(),
    items: z.array(z.string()).min(1),
  }),
});

const publications = defineCollection({
  loader: yamlEntries("publications"),
  schema: z.object({ title: z.string(), year: z.number().int() }),
});

const certifications = defineCollection({
  loader: yamlEntries("certifications"),
  schema: z.object({ title: z.string(), year: z.number().int() }),
});

export const collections = { blog, about, experience, projects, skills, publications, certifications };
