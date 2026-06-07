import { BinaryReader } from './binaryReader';
import type { ColorThread, DstParseResult } from './dstParser';

// SEW thread palette (79 entries) from pyembroidery EmbThreadSew.py
const SEW_PALETTE: number[] = [
  0,0,16777215,16776983,16425056,6059593,4243504,6669000,11305150,16104651,
  16711680,12615680,240,14992221,10824234,14004436,16577172,15782080,16760832,
  13214848,10173771,10533068,8372764,12171705,10526880,10016445,12120304,3574688,
  5211051,3697297,8299,15058378,16344939,14889247,14852488,11900020,14995353,
  14797568,14790100,12779646,8388683,10510512,12599328,13295808,9017430,43520,
  2198049,6139540,5029775,30578,7368816,15925247,11622424,13339143,16224891,
  9988397,10645832,8082762,5192006,5388951,160,38622,11722067,16420795,14574750,
  11882598,6182727,5015583,14998649,13339162,13019714,15511596,16285760,16770309,
  16415354,7069696,3697838,13679280,14925441,
];

function toHex(rgb: number): string {
  return '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
}

export function parseSew(data: Uint8Array): DstParseResult {
  const r = new BinaryReader(data);

  const numColors = r.readU16LE();
  const threads: ColorThread[] = [];
  for (let c = 0; c < numColors; c++) {
    const idx = r.readU16LE() % SEW_PALETTE.length;
    threads.push({
      colorIndex: c,
      hexColor: toHex(SEW_PALETTE[idx] ?? 0),
      stitches: [],
    });
  }
  if (threads.length === 0) {
    threads.push({ colorIndex: 0, stitches: [] });
  }

  r.seek(0x1d78);

  let x = 0, y = 0;
  let colorIdx = 0;
  let afterMove = true;
  let stitchCount = 0, jumpCount = 0;

  while (r.remaining() >= 2) {
    const b0 = r.readU8();
    const b1 = r.readU8();

    if (b0 !== 0x80) {
      // Regular stitch
      const dx = b0 > 127 ? b0 - 256 : b0;
      const dy = b1 > 127 ? b1 - 256 : b1;
      x += dx;
      y -= dy; // SEW negates Y
      const thr = threads[colorIdx] ?? threads[threads.length - 1];
      if (thr) {
        thr.stitches.push({ x, y, isMove: afterMove });
        afterMove = false;
        stitchCount++;
      }
      continue;
    }

    // Control: b0==0x80, ctrl=b1, then 2 more bytes
    if (r.remaining() < 2) { break; }
    const cx = r.readU8();
    const cy = r.readU8();
    const ctrl = b1;

    if (ctrl & 0x01) {
      // Color change
      colorIdx++;
      while (threads.length <= colorIdx) {
        threads.push({ colorIndex: threads.length, stitches: [] });
      }
      afterMove = true;
    } else if (ctrl === 0x04 || ctrl === 0x02) {
      // Move
      x += cx > 127 ? cx - 256 : cx;
      y -= cy > 127 ? cy - 256 : cy;
      afterMove = true;
      jumpCount++;
    } else if (ctrl === 0x10) {
      // Stitch with extra delta encoding
      x += cx > 127 ? cx - 256 : cx;
      y -= cy > 127 ? cy - 256 : cy;
      const thr = threads[colorIdx] ?? threads[threads.length - 1];
      if (thr) {
        thr.stitches.push({ x, y, isMove: afterMove });
        afterMove = false;
        stitchCount++;
      }
    } else {
      break; // End or unknown
    }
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
      stitchCount,
      colorChangeCount: Math.max(0, threads.filter(t => t.stitches.length > 0).length - 1),
      widthMm: isFinite(minX) ? Math.round((maxX - minX) / 10) : 0,
      heightMm: isFinite(minY) ? Math.round((maxY - minY) / 10) : 0,
      jumpCount,
    },
    threads: threads.filter(t => t.stitches.length > 0),
  };
}
