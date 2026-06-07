import { BinaryReader } from './binaryReader';
import type { ColorThread, DstParseResult } from './dstParser';

function toHex(rgb: number): string {
  return '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
}

function signed8(b: number): number { return b > 127 ? b - 256 : b; }
function signed16BE(hi: number, lo: number): number {
  const v = ((hi & 0xff) << 8) | (lo & 0xff);
  return v > 0x7fff ? v - 0x10000 : v;
}
function signed32BE(r: BinaryReader): number {
  const v = r.readU32BE();
  return v > 0x7fffffff ? (v | 0) : v;
}

function skipVp3String(r: BinaryReader): void {
  const len = r.readU16BE();
  r.skip(len);
}

function readColorBlock(
  r: BinaryReader,
  threads: ColorThread[],
  centerX: number,
  centerY: number,
  colorIdx: number,
  stitchCount: { v: number },
): void {
  r.skip(3);                             // \x00\x05\x00
  const distToNext = r.readU32BE();
  const blockEnd = r.position + distToNext;

  const startX = signed32BE(r) / 100; // raw int is in 0.01mm → /100 gives 0.1mm
  const startY = -(signed32BE(r) / 100);
  const absX = startX + centerX; // already in 0.1mm, no further scaling
  const absY = startY + centerY;

  // Read thread color
  const numColors = r.readU8();
  r.skip(1); // transition
  let rgb = 0;
  for (let m = 0; m < numColors; m++) {
    rgb = r.readU24BE();
    r.skip(1); // parts
    r.skip(2); // color_length
  }
  r.skip(2); // thread_type, weight
  skipVp3String(r); // catalog_number
  skipVp3String(r); // description
  skipVp3String(r); // brand

  const thread: ColorThread = {
    colorIndex: colorIdx,
    hexColor: toHex(rgb),
    stitches: [],
  };
  threads.push(thread);

  r.skip(15);
  r.skip(3); // \x0A\xF6\x00

  const stitchByteLen = blockEnd - r.position;
  const stitchBytes = r.readBytes(stitchByteLen);

  let x = absX, y = absY;
  let afterMove = true;
  let i = 0;

  while (i < stitchBytes.length - 1) {
    const bx = signed8(stitchBytes[i]!);
    const by = signed8(stitchBytes[i + 1]!);
    i += 2;

    if ((stitchBytes[i - 2]! & 0xff) !== 0x80) {
      x += bx;
      y += by;
      thread.stitches.push({ x, y, isMove: afterMove });
      afterMove = false;
      stitchCount.v++;
      continue;
    }

    // 0x80 marker
    if (by === 0x01) {
      // Extended stitch (16-bit coords)
      if (i + 4 > stitchBytes.length) { break; }
      const ex = signed16BE(stitchBytes[i]!, stitchBytes[i + 1]!);
      const ey = signed16BE(stitchBytes[i + 2]!, stitchBytes[i + 3]!);
      i += 4;
      x += ex;
      y += ey;
      thread.stitches.push({ x, y, isMove: afterMove });
      afterMove = false;
      stitchCount.v++;
      i += 2; // skip the 0x80 0x02 pair
    } else if (by === 0x02) {
      // skip (only seen after 0x80 0x01)
    } else if (by === 0x03) {
      // trim
      afterMove = true;
    }
  }

  r.seek(blockEnd);
}

export function parseVp3(data: Uint8Array): DstParseResult {
  const r = new BinaryReader(data);

  r.skip(6); // magic "%vsm%\0"
  skipVp3String(r); // software string
  r.skip(7);
  skipVp3String(r); // comments/notes
  r.skip(32);
  const centerX = signed32BE(r) / 100; // raw int in 0.01mm → gives 0.1mm
  const centerY = -(signed32BE(r) / 100);
  r.skip(27);
  skipVp3String(r);
  r.skip(24);
  skipVp3String(r);
  const countColors = r.readU16BE();

  const threads: ColorThread[] = [];
  const sc = { v: 0 };
  let jumpCount = 0;

  for (let i = 0; i < countColors; i++) {
    readColorBlock(r, threads, centerX, centerY, i, sc);
  }

  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const t of threads) {
    for (const s of t.stitches) {
      if (s.x < minX) { minX = s.x; }
      if (s.x > maxX) { maxX = s.x; }
      if (s.y < minY) { minY = s.y; }
      if (s.y > maxY) { maxY = s.y; }
    }
  }

  return {
    metadata: {
      designName: '',
      stitchCount: sc.v,
      colorChangeCount: Math.max(0, countColors - 1),
      widthMm: isFinite(minX) ? Math.round((maxX - minX) / 10) : 0,
      heightMm: isFinite(minY) ? Math.round((maxY - minY) / 10) : 0,
      jumpCount,
    },
    threads: threads.filter(t => t.stitches.length > 0),
  };
}
