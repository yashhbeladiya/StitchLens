// Dahao DHE embroidery format parser.
// Format reverse-engineered from sample file — no public spec exists.
// All coordinates are in units of 0.1 mm.
//
// Layout:
//   0x0000–0x013F  320-byte binary header
//   0x0140–0x0527  500 × 2-byte init records (skip — all identical)
//   0x0528–end     3-byte stitch records until END marker
//
// 3-byte record encoding:
//   b0 = |dx|   magnitude of X delta
//   b1 = type   bit4 = direction sign: 1 → (+dx, +dy), 0 → (−dx, −dy)
//   b2 = |dy|   magnitude of Y delta
//   END when b1 === 0xEF
//
// Stitch type detection by lower nibble of b1:
//   0xE, 0x1, 0x7, 0x8, 0x9 → visible stitch (draw a line to this position)
//   0xF, 0x2                 → needle-up travel/jump (accumulate position, break path)
//   0x3 (rare)               → machine init at file start, ignored
//
// Key discovery: lo=7/8/9 records appear densely interspersed with lo=E/1 records
// within the same satin-fill areas and must be drawn. Without them, the design
// fragments into 1306 isolated segments (53% with ≤3 stitches = scattered dots).
// With them: 12 long connected segments averaging 1492 stitches each.

import type { ColorThread, DstParseResult } from './dstParser';

const STITCH_START = 0x0528;

// Lower nibbles that produce a visible drawn stitch
const DRAW_NIBBLES = new Set([0xE, 0x1, 0x7, 0x8, 0x9]);

export function parseDhe(data: Uint8Array): DstParseResult {
  const threads: ColorThread[] = [{ colorIndex: 0, stitches: [] }];
  let x = 0, y = 0;
  let afterMove = true;
  let stitchCount = 0;
  let jumpCount = 0;
  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;

  for (let i = STITCH_START; i + 2 < data.length; i += 3) {
    const b0 = data[i];
    const b1 = data[i + 1];
    const b2 = data[i + 2];

    if (b1 === 0xef) { break; }

    const positive = (b1 >> 4) & 1;
    x += positive ? b0 : -b0;
    y += positive ? b2 : -b2;

    if (DRAW_NIBBLES.has(b1 & 0x0f)) {
      if (x < minX) { minX = x; }
      if (x > maxX) { maxX = x; }
      if (y < minY) { minY = y; }
      if (y > maxY) { maxY = y; }
      threads[0].stitches.push({ x, y, isMove: afterMove });
      afterMove = false;
      stitchCount++;
    } else {
      afterMove = true;
      jumpCount++;
    }
  }

  const widthMm  = isFinite(minX) ? Math.round((maxX - minX) / 10) : 0;
  const heightMm = isFinite(minY) ? Math.round((maxY - minY) / 10) : 0;

  return {
    metadata: {
      designName: '',
      stitchCount,
      colorChangeCount: 0,
      widthMm,
      heightMm,
      jumpCount,
    },
    threads,
  };
}
