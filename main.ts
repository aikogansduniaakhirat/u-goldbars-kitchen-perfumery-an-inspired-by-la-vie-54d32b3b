// make.fun entry — "Kitchen Perfumery: An Inspired-by La Vie Est Belle Recipe"
// The recipe is composed from typed material records, never pasted as a finished
// string, so the guards below are real: if a weight or note drifts, the build
// fails instead of shipping a blend that does not add up.

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Material = { readonly name: string; readonly grams: number };

// Blend decisions, in grams and days only (never drops, parts or percentages).
const MAX_CODE_POINTS = 800;
const SCALE_STEP_G = 0.1;
const BOTTLE_ML = 50;
const CONCENTRATE_G = 4.5;
const ALCOHOL_G = 25.5;
const TOTAL_G = 30.0;
const MACERATION_DAYS = 14;
const REST_HOURS = 1;
const STIR_MINUTES = 2;
const PATCH_HOURS = 24;

// Public notes of La Vie Est Belle: top / heart / base. Every material is a
// simple perfumery raw or a simple accord (praline, tonka bean) a beginner can
// buy; nothing here reproduces a proprietary formula.
const TOP: readonly Material[] = [
  { name: "blackcurrant", grams: 1.0 },
  { name: "pear", grams: 0.7 },
];

const HEART: readonly Material[] = [
  { name: "iris", grams: 0.6 },
  { name: "jasmine", grams: 0.5 },
  { name: "orange blossom", grams: 0.4 },
];

const BASE: readonly Material[] = [
  { name: "praline", grams: 0.5 },
  { name: "vanilla", grams: 0.4 },
  { name: "patchouli", grams: 0.2 },
  { name: "tonka bean", grams: 0.2 },
];

const ALL_MATERIALS: readonly Material[] = [...TOP, ...HEART, ...BASE];

function grams(value: number): string {
  return `${value.toFixed(1)} g`;
}

function noteRow(label: string, materials: readonly Material[]): string {
  return `${label}: ${materials
    .map((m) => `${m.name} ${grams(m.grams)}`)
    .join(", ")}`;
}

function concentrateSum(): number {
  return ALL_MATERIALS.reduce((acc, m) => acc + m.grams, 0);
}

function composeEntry(): string {
  const concentrate = concentrateSum();
  const total = concentrate + ALCOHOL_G;

  const steps: readonly string[] = [
    `1. Wipe a ${BOTTLE_ML} ml glass bottle and cap with alcohol; let dry.`,
    "2. Weigh the nine materials into a glass beaker on a 0.1 g scale, base notes first.",
    `3. Stir ${STIR_MINUTES} minutes until no streaks remain, then cover and let stand ${REST_HOURS} hour.`,
    `4. Add the ${grams(ALCOHOL_G)} perfumer's alcohol, swirl until clear, pour into the bottle.`,
    `5. Cap and macerate ${MACERATION_DAYS} days in a dark cupboard, shaking once a day.`,
  ];

  const patchTest =
    `Patch test: dab 0.1 g on your inner forearm and wait ${PATCH_HOURS} hours before first wear.`;

  return [
    "Kitchen Belle: 30 g eau de parfum inspired by La Vie Est Belle",
    "",
    noteRow("Top", TOP),
    noteRow("Heart", HEART),
    noteRow("Base", BASE),
    `Concentrate: ${grams(concentrate)} of the nine materials plus ${grams(ALCOHOL_G)} perfumer's alcohol equals ${total.toFixed(1)} g total.`,
    "",
    ...steps,
    patchTest,
  ].join("\n");
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function assertGate(text: string): void {
  // Gate: entry.txt is 1..800 code points and not only whitespace.
  const codePoints = [...text].length;
  if (codePoints < 1 || codePoints > MAX_CODE_POINTS) {
    throw new Error(
      `entry is ${codePoints} code points, gate is 1..${MAX_CODE_POINTS}`,
    );
  }
  if (text.trim().length === 0) {
    throw new Error("entry is only whitespace");
  }

  // Shipped text is plain ASCII UTF-8 with no trailing newline.
  if (!/^[\x20-\x7E\n]*$/.test(text)) {
    throw new Error("entry contains non-ASCII or control characters");
  }
  if (text.endsWith("\n") || text.endsWith("\r")) {
    throw new Error("entry ends with a newline");
  }
  if (text.includes("\r")) {
    throw new Error("entry contains a carriage return");
  }

  // Criterion 3 (grams on a kitchen scale): every weight must sit on the
  // 0.1 g grid, be strictly positive, and be at least one scale step.
  for (const m of ALL_MATERIALS) {
    const steps = m.grams / SCALE_STEP_G;
    if (Math.abs(steps - Math.round(steps)) > 1e-9) {
      throw new Error(
        `${m.name} at ${m.grams} g is off the 0.1 g scale grid`,
      );
    }
    if (m.grams < SCALE_STEP_G) {
      throw new Error(`${m.name} at ${m.grams} g is below one 0.1 g step`);
    }
  }

  // Criterion 3 (grams only): no amount may be given as drops, parts or a
  // percentage instead of grams; those cannot be weighed on a kitchen scale.
  if (/\b(drops?|parts?|percent)\b|%/i.test(text)) {
    throw new Error("entry describes an amount in drops, parts or percent instead of grams");
  }

  // Criterion 2 (all nine public notes): the records must carry exactly the
  // nine notes, and each one must actually appear in the composed text.
  const noteNames = ALL_MATERIALS.map((m) => m.name);
  const required = [
    "blackcurrant",
    "pear",
    "iris",
    "jasmine",
    "orange blossom",
    "praline",
    "vanilla",
    "patchouli",
    "tonka bean",
  ];
  if (ALL_MATERIALS.length !== 9 || noteNames.join("|") !== required.join("|")) {
    throw new Error(
      `materials are [${noteNames.join(", ")}], expected the nine public notes`,
    );
  }
  for (const note of required) {
    const pattern = new RegExp(`\\b${escapeRegExp(note)}\\b`, "i");
    if (!pattern.test(text)) {
      throw new Error(`public note missing from the recipe text: ${note}`);
    }
  }

  // Criterion 3 (amounts add up): the concentrate must sum to the stated 4.5 g,
  // and concentrate plus alcohol must equal the stated 30.0 g finished weight.
  const concentrate = concentrateSum();
  if (Math.abs(concentrate - CONCENTRATE_G) > 1e-9) {
    throw new Error(
      `concentrate sums to ${concentrate.toFixed(1)} g, stated ${CONCENTRATE_G.toFixed(1)} g`,
    );
  }
  if (Math.abs(concentrate + ALCOHOL_G - TOTAL_G) > 1e-9) {
    throw new Error(
      `concentrate + alcohol = ${(concentrate + ALCOHOL_G).toFixed(1)} g, stated ${TOTAL_G.toFixed(1)} g`,
    );
  }
  if (!text.includes(`${grams(CONCENTRATE_G)} of the nine materials`)) {
    throw new Error("concentrate line is missing or not stated in grams");
  }

  // Criterion 4 (steps in order): the five numbered steps must all be present
  // and appear in ascending order, with no sixth numbered line.
  const stepLines = text.split("\n").filter((line) => /^\d+\. /.test(line));
  if (stepLines.length !== 5) {
    throw new Error(`expected 5 numbered steps, found ${stepLines.length}`);
  }
  let cursor = -1;
  for (let i = 0; i < 5; i++) {
    const prefix = `${i + 1}. `;
    const line = stepLines[i];
    if (!line.startsWith(prefix)) {
      throw new Error(`step ${i + 1} is missing or out of order`);
    }
    const at = text.indexOf(line);
    if (at <= cursor) {
      throw new Error(`step ${i + 1} appears out of order: ${line}`);
    }
    cursor = at;
  }
  for (const verb of ["1. Wipe", "2. Weigh", "3. Stir", "4. Add", "5. Cap"]) {
    if (!text.includes(verb)) {
      throw new Error(`step missing or out of order: ${verb}`);
    }
  }

  // Criterion 4 (maceration): a maceration step with a real duration is
  // required; a beginner must not have to guess how long to wait.
  if (!/macerat\w* \d+ days?/i.test(text)) {
    throw new Error("no maceration step with a duration in days");
  }

  // Criterion 5 (one patch-test note, last): the safety note must be one line,
  // start with "Patch test:", and nothing may follow it.
  const lines = text.split("\n");
  const lastLine = lines[lines.length - 1] ?? "";
  if (!/^Patch test: /.test(lastLine)) {
    throw new Error("patch-test note must be the last line");
  }
  if (lines.filter((line) => /patch test/i.test(line)).length !== 1) {
    throw new Error("there is more than one patch-test note");
  }

  // Criterion 5 (no medical advice): the closing note must not promise to
  // cure, treat, diagnose or heal anything, or claim it is safe for skin.
  if (/\b(cure|treat|diagnos\w*|heal\w*)\b|safe for skin/i.test(text)) {
    throw new Error("entry reads as medical advice");
  }
}

function main(): void {
  const text = composeEntry();
  assertGate(text);

  const outputDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  mkdirSync(outputDir, { recursive: true });
  writeFileSync(join(outputDir, "entry.txt"), text, { encoding: "utf8" });

  process.stdout.write(
    `wrote entry.txt: ${[...text].length} code points, ` +
      `${ALL_MATERIALS.length} materials, ${grams(concentrateSum())} concentrate, ` +
      `${grams(concentrateSum() + ALCOHOL_G)} total\n`,
  );
}

main();
