// make.fun entry — "Kitchen Perfumery: An Inspired-by La Vie Est Belle Recipe"
// Gate: /output/entry.txt is UTF-8 text of 1..800 characters, not only whitespace.
// The recipe is built from the public note pyramid only; amounts are grams a
// kitchen scale can actually hit, and they are summed in code so an edit cannot
// ship a blend that does not add up.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const MAX_CHARS = 800;
const ALCOHOL_G = 24;

type Material = { name: string; grams: number };

const TOP: Material[] = [
  { name: "blackcurrant", grams: 1.2 },
  { name: "pear", grams: 0.8 },
];
const HEART: Material[] = [
  { name: "iris", grams: 0.6 },
  { name: "jasmine", grams: 0.7 },
  { name: "orange blossom", grams: 0.5 },
];
const BASE: Material[] = [
  { name: "praline", grams: 0.6 },
  { name: "vanilla", grams: 0.7 },
  { name: "patchouli", grams: 0.3 },
  { name: "tonka bean", grams: 0.6 },
];

function line(label: string, mats: Material[]): string {
  return `${label}: ${mats.map((m) => `${m.name} ${m.grams.toFixed(1)} g`).join(", ")}`;
}

function recipe(): string {
  const all = [...TOP, ...HEART, ...BASE];
  const concentrate = all.reduce((s, m) => s + m.grams, 0);
  if (all.length !== 9) throw new Error(`expected 9 materials, got ${all.length}`);
  if (Math.abs(concentrate - 6) > 1e-9) throw new Error(`concentrate is ${concentrate} g, expected 6.0`);
  const total = concentrate + ALCOHOL_G;

  return [
    "La Vie Est Belle, kitchened: an original blend from the public notes (EDP, 30 g).",
    "",
    line("Top", TOP),
    line("Heart", HEART),
    line("Base", BASE),
    `Concentrate: ${concentrate.toFixed(1)} g, plus ${ALCOHOL_G} g perfumer's alcohol = ${total} g of edp.`,
    "",
    "1. Weigh the nine materials into a 30 ml glass beaker on a 0.01 g scale.",
    "2. Stir 5 minutes with a glass rod, cover, rest an hour.",
    `3. Add the ${ALCOHOL_G} g of perfumer's alcohol, swirl until clear, cap it.`,
    "4. Macerate 21 days in a dark cupboard, swirling once a week.",
    "5. Chill 24 hours, filter through a coffee filter into a 30 ml sprayer, rest 2 days.",
    "",
    "Patch test: dab one drop on your inner forearm, wait 24 hours, and only then wear it anywhere.",
  ].join("\n");
}

function gate(text: string): void {
  const n = [...text].length;
  if (n < 1 || n > MAX_CHARS) throw new Error(`entry is ${n} code points, cap ${MAX_CHARS}`);
  if (text.trim().length === 0) throw new Error("entry is only whitespace");
  // criterion 3: every amount has to be reachable on a 0.1 g kitchen scale
  for (const m of [...TOP, ...HEART, ...BASE]) {
    if (Math.abs(m.grams * 10 - Math.round(m.grams * 10)) > 1e-9) {
      throw new Error(`${m.name} at ${m.grams} g is not weighable on a 0.1 g scale`);
    }
  }
  // criterion 4: the five steps must appear in order, or a beginner has to guess
  let cursor = -1;
  for (const step of ["1. Weigh", "2. Stir", "3. Add", "4. Macerate", "5. Chill"]) {
    const at = text.indexOf(step);
    if (at <= cursor) throw new Error(`step out of order or missing: ${step}`);
    cursor = at;
  }
  for (const note of ["blackcurrant", "pear", "iris", "jasmine", "orange blossom",
                      "praline", "vanilla", "patchouli", "tonka"]) {
    if (!text.includes(note)) throw new Error(`public note missing from recipe: ${note}`);
  }
  if (!/macere?ate|macerat/i.test(text)) throw new Error("no maceration step");
  if (!/patch test/i.test(text)) throw new Error("no patch-test note");
  const lastLine = text.trim().split("\n").pop() as string;
  if (!/^patch test/i.test(lastLine)) throw new Error("patch test must be the closing line");
  if (/\b(cure|treat|diagnos)\w*/i.test(text)) throw new Error("reads as medical advice");
}

function main(): void {
  const text = recipe();
  gate(text);
  const dir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "entry.txt"), text, { encoding: "utf8" });
  process.stdout.write(`wrote ${[...text].length} chars, 9 materials, 30 g total\n`);
}

main();
