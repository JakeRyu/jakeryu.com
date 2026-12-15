import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { Resvg } from "@resvg/resvg-js";
import satori from "satori";
import { site } from "../site";
// Jake's photo as a data URL, kept at 400px: twice the size it is drawn at.
import photo from "../assets/jake.jpeg?inline";

const require = createRequire(import.meta.url);

// The light-theme tokens from src/styles/global.css.
const ground = "#f3f5f7";
const ink = "#14202b";
const muted = "#566573";
const accent = "#e0561b";

const width = 1200;
const height = 630;

const geist = ([400, 700] as const).map((weight) => ({
  name: "Geist",
  data: readFileSync(require.resolve(`@fontsource/geist-sans/files/geist-sans-latin-${weight}-normal.woff`)),
  weight,
  style: "normal" as const,
}));

// Noto Sans KR ships as numbered subsets, each with a unicode-range, so
// Korean text needs the subsets that cover its characters. satori reads
// woff but not woff2.
const notoDir = require.resolve("@fontsource/noto-sans-kr/700.css").replace(/700\.css$/, "");
const notoSubsets = [...readFileSync(`${notoDir}700.css`, "utf8").matchAll(/noto-sans-kr-(\d+)-700-normal\.woff\).*?\n\s*unicode-range: ([^;]+);/g)].map(
  ([, index, ranges]) => ({
    file: `${notoDir}files/noto-sans-kr-${index}-700-normal.woff`,
    ranges: ranges.split(",").map((range) => {
      const [from, to = from] = range.trim().slice(2).split("-");
      return [parseInt(from, 16), parseInt(to, 16)] as const;
    }),
  }),
);

// satori only falls back between differently named fonts, so each subset gets
// its own name and the title lists them all as its font-family.
function notoFor(text: string) {
  const files = new Set<string>();
  for (const char of new Set(text)) {
    const code = char.codePointAt(0)!;
    const subset = notoSubsets.find(({ ranges }) => ranges.some(([from, to]) => code >= from && code <= to));
    if (subset) files.add(subset.file);
  }
  return [...files].map((file) => ({ name: `Noto Sans KR ${file}`, data: readFileSync(file), weight: 700 as const, style: "normal" as const }));
}

type Node = { type: string; props: Record<string, unknown> };
const el = (type: string, style: Record<string, unknown>, children?: unknown): Node => ({ type, props: { style, children } });

async function render(tree: Node, fonts: Parameters<typeof satori>[1]["fonts"]): Promise<Buffer> {
  const svg = await satori(tree as Parameters<typeof satori>[0], { width, height, fonts });
  return new Resvg(svg, { fitTo: { mode: "width", value: width } }).render().asPng();
}

// WhatsApp and others show a small preview as a square cut from the middle, so the
// content is one 560px column centred in the image; only the accent edge lies outside.
const frame = (...children: Node[]) =>
  el("div", { display: "flex", justifyContent: "center", width, height, boxSizing: "border-box", padding: "72px 0", background: ground, borderLeft: `16px solid ${accent}`, fontFamily: "Geist" }, [
    el("div", { display: "flex", flexDirection: "column", justifyContent: "space-between", alignItems: "center", width: 560, textAlign: "center" }, children),
  ]);

// A post's image: its title in the light-theme palette, with the site name.
// Titles are centred and balanced; Korean posts set the title in Noto Sans KR and
// break between words (like the page's word-break: keep-all).
export function postImage(title: string, language: "en" | "ko"): Promise<Buffer> {
  const noto = language === "ko" ? notoFor(title) : [];
  const titleFamily = noto.length > 0 ? noto.map((font) => `"${font.name}"`).join(", ") : "Geist";
  // Longer titles step down in size so they stay inside the column.
  const fontSize = title.length > 40 ? 48 : title.length > 20 ? 56 : 72;
  const tree = frame(
    el("div", { display: "flex", justifyContent: "center", fontFamily: titleFamily, fontSize, fontWeight: 700, lineHeight: 1.25, letterSpacing: -1.5, color: ink, overflow: "hidden", textWrap: "balance", ...(language === "ko" && { wordBreak: "keep-all" }) }, title),
    el("div", { display: "flex", fontSize: 32, fontWeight: 700, color: accent }, site.name),
  );
  return render(tree, [...noto, ...geist]);
}


// The one image shared by every page that is not a post: Jake's photo in a circle
// above the name and role, together in the vertical middle. The domain is left out,
// because link previews print it under the image.
export function defaultImage(): Promise<Buffer> {
  const tree = frame(
    el("div", { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", flexGrow: 1 }, [
      { type: "img", props: { src: photo, width: 200, height: 200, style: { borderRadius: 100 } } },
      el("div", { display: "flex", fontSize: 96, fontWeight: 700, letterSpacing: -3, color: ink, marginTop: 28 }, site.name),
      el("div", { display: "flex", fontSize: 40, fontWeight: 400, color: muted, marginTop: 8 }, site.role),
    ]),
  );
  return render(tree, geist);
}
