// News-image entry for make.fun (u-nenkmaulana98-ops-today-s-news-in-one-image-sum-up-b7b495f1):
// sum up Sunday 6 December 2026 in one image. Node 22, standard library only.
// The program copies the front-page image that sits beside this file to
// /output/entry.png, byte for byte, so both grader runs write identical bytes.
// No network, no randomness.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { closeSync, copyFileSync, fstatSync, openSync, readFileSync, readSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Read a PNG's header so a truncated or swapped file is caught by more than
// the hash alone. The gate runs this helper on the source and again on the
// destination after copying, so both ends of the copy are checked the same
// way. hasIhdr is true only when the first chunk really is IHDR
// (13 bytes, right after the 8-byte signature); width/height are read only
// from a real IHDR, so a file with a valid signature but garbage after it
// reports 0x0.
function readPngInfo(path: string): { size: number; isPng: boolean; hasIhdr: boolean; width: number; height: number } {
  const fd = openSync(path, 'r');
  const size = fstatSync(fd).size;
  const head = Buffer.alloc(Math.min(size, 33));
  readSync(fd, head, 0, head.length, 0);
  closeSync(fd);
  const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const isPng = head.subarray(0, 8).equals(pngSig);
  const hasIhdr =
    isPng && head.length >= 25 && head.readUInt32BE(8) === 13 && head.subarray(12, 16).toString('ascii') === 'IHDR';
  return {
    size,
    isPng,
    hasIhdr,
    width: hasIhdr ? head.readUInt32BE(16) : 0,
    height: hasIhdr ? head.readUInt32BE(20) : 0,
  };
}

const here = dirname(fileURLToPath(import.meta.url));
const src = join(here, 'entry.png');
const dest = join(process.env.MAKEFUN_OUTPUT_DIR ?? '/output', 'entry.png');

copyFileSync(src, dest);

// Gate check with the same limits the grader enforces: a whole PNG or JPEG of at
// most 1 MiB and 1024 by 1024 pixels. The same helper reads the source and the
// destination, so a copy that lands truncated or swapped fails here instead of
// passing on the source alone. Problems go to stderr and fail the run, so
// a bad image never slips through as a silent pass.
function gateProblems(label: string, info: ReturnType<typeof readPngInfo>): string[] {
  const found: string[] = [];
  if (!info.isPng) found.push(`${label} is not a PNG file`);
  if (!info.hasIhdr) found.push(`${label} has no valid IHDR chunk`);
  if (info.size > 1048576) found.push(`${label} is ${info.size} bytes (max 1048576)`);
  if (info.width > 1024 || info.height > 1024)
    found.push(`${label} is ${info.width}x${info.height} pixels (max 1024x1024)`);
  return found;
}

const srcInfo = readPngInfo(src);
const destInfo = readPngInfo(dest);
const problems: string[] = [
  ...gateProblems('entry.png', srcInfo),
  ...gateProblems('output entry.png', destInfo),
];
if (srcInfo.size !== destInfo.size)
  problems.push(`copy size mismatch: source ${srcInfo.size} bytes, output ${destInfo.size} bytes`);
if (srcInfo.width !== destInfo.width || srcInfo.height !== destInfo.height)
  problems.push(
    `copy dimensions mismatch: source ${srcInfo.width}x${srcInfo.height}, output ${destInfo.width}x${destInfo.height}`,
  );
if (problems.length > 0) {
  for (const p of problems) console.error(`main.ts: ${p}`);
  process.exitCode = 1;
} else {
  console.error(
    `main.ts: copied entry.png (${srcInfo.size} bytes, ${srcInfo.width}x${srcInfo.height}); destination verified as the same PNG`,
  );
}

// Verify the copy is byte-for-byte identical to the source, so both grader runs
// (which run this same program) write the same bytes.
const srcHash = createHash('sha256').update(readFileSync(src)).digest('hex');
const destHash = createHash('sha256').update(readFileSync(dest)).digest('hex');
if (srcHash !== destHash) {
  console.error('main.ts: copy hash mismatch');
  process.exitCode = 1;
} else {
  console.error(`main.ts: copy verified sha256 ${srcHash}`);
}
