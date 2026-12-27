#!/usr/bin/env node
/**
 * The Microsoft Store package's pictures, from src/app/icon.svg (the one
 * source of the mark; scripts/make-icon.mjs makes the .ico files from it)
 * and, for pictures of 32 pixels and under, scripts/icon-small.svg.
 * They are committed in store/Assets, so a release never runs this. It needs
 * sharp, which is not a project dependency:
 *   npm install sharp --no-save && node scripts/make-store-art.mjs
 *
 * Windows picks a picture by the qualifier in its name: `scale-200` for a
 * dense screen, `targetsize-32` for a taskbar or list icon of that size, and
 * `altform-unplated` so Windows draws it without a plate of its own behind
 * it. The names are what the package's resource index (resources.pri, made
 * by the Store package workflow) is built from.
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { join } from "node:path";

const require = createRequire(join(process.cwd(), "package.json"));
const sharp = require(process.env.SHARP_FROM ?? "sharp");

const svg = await readFile("src/app/icon.svg");
const svgSmall = await readFile("scripts/icon-small.svg");
const out = "store/Assets";
await mkdir(out, { recursive: true });

const square = (size) => sharp(size <= 32 ? svgSmall : svg, { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

/** [file name, pixels] */
const files = [
  ["Square44x44Logo.scale-100.png", 44],
  ["Square44x44Logo.scale-200.png", 88],
  ...[16, 24, 32, 48, 256].flatMap((n) => [
    [`Square44x44Logo.targetsize-${n}.png`, n],
    [`Square44x44Logo.targetsize-${n}_altform-unplated.png`, n],
  ]),
  ["Square150x150Logo.scale-100.png", 150],
  ["Square150x150Logo.scale-200.png", 300],
  ["StoreLogo.scale-100.png", 50],
  ["StoreLogo.scale-200.png", 100],
];
for (const [name, size] of files) {
  await writeFile(join(out, name), await square(size));
  console.log(name, size);
}
// The picture the Store's own listing asks for (uploaded by hand in Partner Center).
await mkdir("store/listing", { recursive: true });
await writeFile("store/listing/icon-300.png", await square(300));
console.log("store/listing/icon-300.png 300");
