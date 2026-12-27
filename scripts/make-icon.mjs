#!/usr/bin/env node
/**
 * Regenerates every icon file from src/app/icon.svg (and, for the sizes
 * of 32 pixels and under, from scripts/icon-small.svg: the same mark with
 * what is too fine for those sizes left out):
 * - nirnside.ico (repo root): the shortcut's icon, shipped in the bundle;
 * - src/app/favicon.ico: the browser tab (a Next file convention);
 * - installer/rsrc_windows_amd64.syso: the icon inside Nirnside.exe. Go links
 *   that file into the launcher as it is, so only its icon images are
 *   swapped here; its version resource is carried over untouched.
 *
 * All three are committed: players never run this. It needs sharp, which is
 * NOT a project dependency so player installs never download it:
 *   npm install sharp --no-save && node scripts/make-icon.mjs
 *
 * `--check` writes nothing: it rebuilds the .syso from the committed .ico and
 * fails unless the result is the committed .syso byte for byte, which is the
 * proof that the swap understands the file's layout.
 */
import { readFile, writeFile } from "node:fs/promises";
import { argv } from "node:process";

const SVG = "src/app/icon.svg";
const SVG_SMALL = "scripts/icon-small.svg";
/** Up to this many pixels, the small drawing is used. */
const SMALL_UP_TO = 32;
const OUT = "nirnside.ico";
const DENSITY = 400;

const SIZES_BMP = [16, 24, 32, 48];
const SIZES_PNG = [64, 128, 256];

const SYSO = "installer/rsrc_windows_amd64.syso";
const RT_ICON = 3;
const RT_GROUP_ICON = 14;

/** The images inside an .ico file, as { size, data }. */
function icoImages(ico) {
  const count = ico.readUInt16LE(4);
  return Array.from({ length: count }, (_, i) => {
    const e = 6 + 16 * i;
    const length = ico.readUInt32LE(e + 8);
    const start = ico.readUInt32LE(e + 12);
    return { size: ico.readUInt8(e) || 256, data: ico.subarray(start, start + length) };
  });
}

/**
 * The launcher's resource object with its icon images replaced.
 *
 * The file is a COFF object holding one .rsrc section: a three-level
 * directory (type, name, language), then one 16-byte data entry per
 * resource, then the resources themselves, each starting on an 8-byte
 * boundary. The directories and the relocations (one per data entry) do not
 * depend on the images, so they are kept; only the data entries' offsets and
 * sizes, the icon group's sizes and the data are rewritten.
 */
function swapExeIcons(syso, images) {
  if (syso.readUInt16LE(0) !== 0x8664 || syso.readUInt16LE(2) !== 1) throw new Error("unexpected .syso: not a one-section x64 object");
  const SECTION = 20;
  if (syso.toString("latin1", SECTION, SECTION + 5) !== ".rsrc") throw new Error("unexpected .syso: no .rsrc section");
  const rawSize = syso.readUInt32LE(SECTION + 16);
  const rawAt = syso.readUInt32LE(SECTION + 20);
  const relocAt = syso.readUInt32LE(SECTION + 24);
  const relocCount = syso.readUInt16LE(SECTION + 32);
  const symbolsAt = syso.readUInt32LE(8);
  if (relocAt !== rawAt + rawSize || symbolsAt !== relocAt + relocCount * 10) throw new Error("unexpected .syso layout");
  const section = syso.subarray(rawAt, rawAt + rawSize);

  // Walk the directory: every leaf is { type, entry (its data entry's offset), at, size }.
  const leaves = [];
  const walk = (dir, type) => {
    const entries = section.readUInt16LE(dir + 12) + section.readUInt16LE(dir + 14);
    for (let i = 0; i < entries; i++) {
      const id = section.readUInt32LE(dir + 16 + i * 8);
      const to = section.readUInt32LE(dir + 20 + i * 8);
      if (to & 0x80000000) walk(to & 0x7fffffff, type ?? id);
      else leaves.push({ type, entry: to, at: section.readUInt32LE(to), size: section.readUInt32LE(to + 4) });
    }
  };
  walk(0, null);
  leaves.sort((a, b) => a.at - b.at);
  if (leaves.length !== relocCount) throw new Error("unexpected .syso: data entries and relocations differ");
  const icons = leaves.filter((l) => l.type === RT_ICON);
  const groups = leaves.filter((l) => l.type === RT_GROUP_ICON);
  if (groups.length !== 1) throw new Error("unexpected .syso: not exactly one icon group");

  // The group lists the icons in the order they are stored; each is matched to the new image of its size.
  const group = Buffer.from(section.subarray(groups[0].at, groups[0].at + groups[0].size));
  if (group.readUInt16LE(4) !== icons.length) throw new Error("unexpected .syso: icon group and icons differ");
  const bySize = new Map(images.map((img) => [img.size, img.data]));
  const fresh = icons.map((_, i) => {
    const e = 6 + 14 * i;
    const size = group.readUInt8(e) || 256;
    const data = bySize.get(size);
    if (!data) throw new Error(`no ${size}px image for the exe icon`);
    group.writeUInt32LE(data.length, e + 8);
    return data;
  });

  const dataStart = leaves[0].at;
  const head = Buffer.from(section.subarray(0, dataStart));
  const parts = [];
  let at = dataStart;
  for (const leaf of leaves) {
    const data = leaf.type === RT_ICON ? fresh[icons.indexOf(leaf)] : leaf.type === RT_GROUP_ICON ? group : section.subarray(leaf.at, leaf.at + leaf.size);
    head.writeUInt32LE(at, leaf.entry);
    head.writeUInt32LE(data.length, leaf.entry + 4);
    const padded = Math.ceil(data.length / 8) * 8;
    parts.push(data, Buffer.alloc(padded - data.length));
    at += padded;
  }
  const body = Buffer.concat([head, ...parts]);
  const header = Buffer.from(syso.subarray(0, rawAt));
  header.writeUInt32LE(rawAt + body.length + relocCount * 10, 8);
  header.writeUInt32LE(body.length, SECTION + 16);
  header.writeUInt32LE(rawAt + body.length, SECTION + 24);
  return Buffer.concat([header, body, syso.subarray(relocAt)]);
}

if (argv.includes("--check")) {
  const committed = await readFile(SYSO);
  const rebuilt = swapExeIcons(committed, icoImages(await readFile(OUT)));
  if (!rebuilt.equals(committed)) throw new Error(`${SYSO} is not what ${OUT} rebuilds to`);
  console.log(`${SYSO} matches ${OUT}`);
  process.exit(0);
}

// Loaded here, not at the top, so --check runs without it.
const { default: sharp } = await import("sharp");
const svg = await readFile(SVG);
const svgSmall = await readFile(SVG_SMALL);
const drawing = (size) => (size <= SMALL_UP_TO ? svgSmall : svg);

async function rgba(size) {
  return sharp(drawing(size), { density: DENSITY }).resize(size, size).raw().toBuffer();
}

async function png(size) {
  return sharp(drawing(size), { density: DENSITY }).resize(size, size).png().toBuffer();
}

/** Classic 32bpp BMP entry: BITMAPINFOHEADER + bottom-up BGRA + empty AND mask. */
function bmpEntry(size, rgbaBuf) {
  if (rgbaBuf.length !== size * size * 4) {
    throw new Error(`unexpected raw buffer size for ${size}px`);
  }
  const row = size * 4;
  const pixels = Buffer.alloc(row * size);
  for (let y = 0; y < size; y++) {
    const src = rgbaBuf.subarray(y * row, (y + 1) * row);
    const dst = pixels.subarray((size - 1 - y) * row, (size - y) * row);
    for (let x = 0; x < size; x++) {
      dst[x * 4 + 0] = src[x * 4 + 2];
      dst[x * 4 + 1] = src[x * 4 + 1];
      dst[x * 4 + 2] = src[x * 4 + 0];
      dst[x * 4 + 3] = src[x * 4 + 3];
    }
  }
  const maskRow = Math.ceil(size / 32) * 4;
  const mask = Buffer.alloc(maskRow * size);
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8);
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  header.writeUInt32LE(pixels.length + mask.length, 20);
  return Buffer.concat([header, pixels, mask]);
}

const images = [];
for (const size of SIZES_BMP) {
  images.push({ size, data: bmpEntry(size, await rgba(size)) });
}
for (const size of SIZES_PNG) {
  images.push({ size, data: await png(size) });
}

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);
let offset = 6 + 16 * images.length;
const dir = Buffer.alloc(16 * images.length);
images.forEach((img, i) => {
  const e = 16 * i;
  const dim = img.size >= 256 ? 0 : img.size;
  dir.writeUInt8(dim, e);
  dir.writeUInt8(dim, e + 1);
  dir.writeUInt8(0, e + 2);
  dir.writeUInt8(0, e + 3);
  dir.writeUInt16LE(1, e + 4);
  dir.writeUInt16LE(32, e + 6);
  dir.writeUInt32LE(img.data.length, e + 8);
  dir.writeUInt32LE(offset, e + 12);
  offset += img.data.length;
});

const ico = Buffer.concat([header, dir, ...images.map((i) => i.data)]);
await writeFile(OUT, ico);
// Keep the browser favicon (a Next file convention) in lockstep with the
// Windows shell icon so every surface shows the same mark.
await writeFile("src/app/favicon.ico", ico);
// And the icon inside Nirnside.exe.
const syso = swapExeIcons(await readFile(SYSO), images);
await writeFile(SYSO, syso);

// Self-check: read it back and validate the container.
const back = await readFile(OUT);
if (back.readUInt16LE(0) !== 0 || back.readUInt16LE(2) !== 1) throw new Error("bad ico header");
if (back.readUInt16LE(4) !== images.length) throw new Error("bad ico count");
let cursor = 6;
for (const img of images) {
  const w = back.readUInt8(cursor) || 256;
  if (w !== img.size) throw new Error(`entry size mismatch: ${w} != ${img.size}`);
  cursor += 16;
}
console.log(`wrote ${OUT}: ${images.map((i) => i.size).join(", ")} px (${ico.length} bytes)`);
console.log(`wrote ${SYSO} (${syso.length} bytes)`);

if (argv.includes("--preview")) {
  await sharp(svg, { density: DENSITY }).resize(32, 32).png().toFile("/tmp/icon-32.png");
  console.log("wrote /tmp/icon-32.png");
}
