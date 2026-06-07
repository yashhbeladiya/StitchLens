import { BinaryReader } from './binaryReader';
import type { ColorThread, DstParseResult } from './dstParser';

// PEC built-in thread palette (65 entries) from pyembroidery EmbThreadPec.py
const PEC_PALETTE: number[] = [
  0x1a0a94,0x0f75ff,0x00bcd8,0xc0c0c0,0xc0c0c0,0xff0000,0xe23b0a,0xff7926,
  0xffbd42,0xffe660,0x808000,0x00a551,0x006000,0x00a551,0x82c99a,0x00af4f,
  0x59bb8b,0x00a551,0x28cec6,0xb9f4f4,0x3c8fcf,0x2976b1,0x1d4696,0x28c6cf,
  0x34a5e8,0x2534d6,0x3f23b3,0x6603a1,0xa500a5,0xe64dde,0xff00ff,0xff9999,
  0xff1abc,0xff6f83,0xf54d8b,0xc8009b,0x9c0046,0x7e0046,0x6e0023,0x3f1a1a,
  0x210f0f,0x430000,0x7e0000,0xa50000,0xd40000,0xf06f30,0xff8c00,0xf09000,
  0xe0c000,0xfefefe,0xffff00,0xfefaaa,0xfedd59,0xf0b42e,0xf5a00f,0xd3790b,
  0x7b4700,0x603a00,0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,0xffffff,
];

function toHex(rgb: number): string {
  return '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
}

function signed7(b: number): number { return b > 63 ? b - 128 : b; }
function signed12(code: number): number {
  const v = code & 0xfff;
  return v > 0x7ff ? v - 0x1000 : v;
}

function readPecStitches(
  r: BinaryReader,
  threads: ColorThread[],
): { stitchCount: number; jumpCount: number } {
  const FLAG_LONG = 0x80, JUMP = 0x10, TRIM = 0x20;
  let x = 0, y = 0;
  let afterMove = true;
  let colorIdx = 0;
  let stitchCount = 0, jumpCount = 0;

  while (r.remaining() >= 2) {
    const v1 = r.readU8();
    const v2raw = r.readU8();

    if (v1 === 0xff && v2raw === 0x00) break; // END
    if (v1 === 0xfe && v2raw === 0xb0) {
      r.skip(1); // color change — skip 1 byte
      colorIdx++;
      afterMove = true;
      continue;
    }

    let jump = false, trim = false;
    let dx: number, dy: number;
    let v2 = v2raw;

    if (v1 & FLAG_LONG) {
      if (v1 & TRIM) { trim = true; }
      if (v1 & JUMP) { jump = true; }
      const code = (v1 << 8) | v2;
      dx = signed12(code);
      if (r.remaining() < 1) break;
      v2 = r.readU8();
    } else {
      dx = signed7(v1);
    }

    if (v2 & FLAG_LONG) {
      if (v2 & TRIM) { trim = true; }
      if (v2 & JUMP) { jump = true; }
      if (r.remaining() < 1) break;
      const v3 = r.readU8();
      dy = signed12((v2 << 8) | v3);
    } else {
      dy = signed7(v2);
    }

    x += dx;
    y += dy;

    if (jump || trim) {
      afterMove = true;
      jumpCount++;
    } else {
      const thr = threads[colorIdx] ?? threads[threads.length - 1];
      if (thr) {
        thr.stitches.push({ x, y, isMove: afterMove });
        afterMove = false;
        stitchCount++;
      }
    }
  }
  return { stitchCount, jumpCount };
}

function parsePecBlock(
  r: BinaryReader,
  loadedColors: number[], // RGB values loaded from PES header
): DstParseResult {
  r.skip(3);                   // "LA:"
  const label = r.readString(16).replace(/\0/g, '').trim();
  r.skip(0x0f);
  const graphicByteStride = r.readU8();
  const graphicIconHeight = r.readU8();
  r.skip(0x0c);
  const colorChanges = r.readU8();
  const countColors = colorChanges + 1;

  const colorBytes = r.readBytes(countColors);
  const threads: ColorThread[] = [];

  if (loadedColors.length >= countColors) {
    for (let i = 0; i < countColors; i++) {
      threads.push({ colorIndex: i, hexColor: toHex(loadedColors[i] ?? 0), stitches: [] });
    }
  } else {
    for (let i = 0; i < countColors; i++) {
      const idx = colorBytes[i] ?? 0;
      threads.push({
        colorIndex: i,
        hexColor: toHex(PEC_PALETTE[idx % PEC_PALETTE.length] ?? 0),
        stitches: [],
      });
    }
  }

  // seek past remaining header bytes before stitch block
  r.skip(0x1d0 - colorChanges);
  const stitchBlockEnd = r.readU8() | (r.readU8() << 8) | (r.readU8() << 16);
  r.skip(0x0b);

  const { stitchCount, jumpCount } = readPecStitches(r, threads);

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const t of threads) {
    for (const s of t.stitches) {
      if (!s.isMove) {
        if (s.x < minX) { minX = s.x; }
        if (s.x > maxX) { maxX = s.x; }
        if (s.y < minY) { minY = s.y; }
        if (s.y > maxY) { maxY = s.y; }
      }
    }
  }

  return {
    metadata: {
      designName: label,
      stitchCount,
      colorChangeCount: countColors - 1,
      widthMm: isFinite(minX) ? Math.round((maxX - minX) / 10) : 0,
      heightMm: isFinite(minY) ? Math.round((maxY - minY) / 10) : 0,
      jumpCount,
    },
    threads: threads.filter(t => t.stitches.length > 0),
  };
}

// Try to read thread list from PES v5+ headers.
// Returns loaded hex color list; empty on failure or older versions.
function tryReadPesHeaderColors(r: BinaryReader, version: string): number[] {
  try {
    const V5_LIKE = ['#PES0050', '#PES0055', '#PES0056', '#PES0060',
                     '#PES0070', '#PES0080', '#PES0090', '#PES0100'];
    if (!V5_LIKE.includes(version)) { return []; }

    r.skip(4);
    // Skip 5 pascal strings (metadata)
    for (let i = 0; i < 5; i++) { const l = r.readU8(); r.skip(l); }
    const skip1 = ['#PES0050', '#PES0055', '#PES0056'].includes(version) ? 24 : 36;
    r.skip(skip1);
    if (version === '#PES0090' || version === '#PES0100') {
      const l = r.readU8(); r.skip(l); // hoop_name
      r.skip(version === '#PES0090' ? 30 : 38);
    }
    const l2 = r.readU8(); r.skip(l2); // image string
    r.skip(24);
    const fills = r.readU16LE();
    if (fills !== 0) { return []; }
    const motifs = r.readU16LE();
    if (motifs !== 0) { return []; }
    const feathers = r.readU16LE();
    if (feathers !== 0) { return []; }
    const countThreads = r.readU16LE();
    const colors: number[] = [];
    for (let i = 0; i < countThreads; i++) {
      // catalog_number: pascal string
      const cl = r.readU8(); r.skip(cl);
      const rgb = r.readU24BE();
      colors.push(rgb & 0xffffff);
      r.skip(5);
      // description, brand, chart: pascal strings
      for (let j = 0; j < 3; j++) { const sl = r.readU8(); r.skip(sl); }
    }
    return colors;
  } catch {
    return [];
  }
}

export function parsePes(data: Uint8Array): DstParseResult {
  const r = new BinaryReader(data);
  const magic = r.readString(8);
  const isPEC = magic === '#PEC0001';

  if (isPEC) {
    return parsePecBlock(r, []);
  }

  const pecBlockPos = r.readU32LE();
  const savedPos = r.position;

  // Try header colors (v5+)
  let headerColors: number[] = [];
  try {
    r.seek(savedPos);
    headerColors = tryReadPesHeaderColors(r, magic);
  } catch { /* fall through */ }

  r.seek(pecBlockPos);
  const result = parsePecBlock(r, headerColors);
  if (!result.metadata.designName) {
    result.metadata.designName = '';
  }
  return result;
}
