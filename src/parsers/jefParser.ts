import { BinaryReader } from './binaryReader';
import type { ColorThread, DstParseResult } from './dstParser';

// JEF thread palette (79 entries, index 0-78) from pyembroidery EmbThreadJef.py
const JEF_PALETTE: number[] = [
  0x000000,0x000000,0xffffff,0xffff17,0xff6600,0x2f5933,0x237336,0x65c2c8,
  0xab5a96,0xf669a0,0xff0000,0xb1704e,0x0b2f84,0xe4c35d,0x481a05,0xac9cc7,
  0xfcf294,0xf999b7,0xfab381,0xc9a480,0x970533,0xa0b8cc,0x7fc21c,0xe5e5e5,
  0x889b9b,0x98d6bd,0xb2e1e3,0x368ba0,0x4f83ab,0x386a91,0x071650,0xf999a2,
  0xf9676b,0xe3311f,0xe2a188,0xb59474,0xe4cf99,0xffcb00,0xe1add4,0xc3007e,
  0x80004b,0x540571,0xb10525,0xcae0c0,0x899856,0x5c941a,0x003114,0x5dae94,
  0x4cbf8f,0x007772,0x595b61,0xfffff2,0xb15818,0xcb8a07,0x986c80,0x98692d,
  0x4d3419,0x4c330b,0x33200a,0x523a97,0x0d217e,0x1e77ac,0xb2dd53,0xf33689,
  0xde649e,0x984161,0x4c5612,0x4c881f,0xe4de79,0xcb8a1a,0xcba21c,0xff9805,
  0xfcb257,0xffe505,0xf0331f,0x1a842d,0x386cae,0xe3c4b4,0xe3ac81,
];

function toHex(rgb: number): string {
  return '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
}

export function parseJef(data: Uint8Array): DstParseResult {
  const r = new BinaryReader(data);

  const stitchOffset = r.readU32LE();
  r.skip(20);                          // offset 4..23
  const countColors = r.readU32LE();   // offset 24
  r.skip(88);                          // offset 28..115

  // Build thread list from palette indices at offset 116
  const threads: ColorThread[] = [];
  for (let i = 0; i < countColors; i++) {
    const idx = r.readU32LE();
    threads.push({
      colorIndex: i,
      hexColor: toHex(JEF_PALETTE[Math.abs(idx) % JEF_PALETTE.length] ?? 0),
      stitches: [],
    });
  }
  if (threads.length === 0) {
    threads.push({ colorIndex: 0, stitches: [] });
  }

  r.seek(stitchOffset);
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
      y += dy;
      const thr = threads[colorIdx] ?? threads[threads.length - 1];
      if (thr) {
        thr.stitches.push({ x, y, isMove: afterMove });
        afterMove = false;
        stitchCount++;
      }
      continue;
    }

    // Control record — always followed by 2 more bytes
    if (r.remaining() < 2) { break; }
    const cx = r.readU8();
    const cy = r.readU8();
    const cdx = cx > 127 ? cx - 256 : cx;
    const cdy = cy > 127 ? cy - 256 : cy;
    const ctrl = b1;

    if (ctrl === 0x02) {
      // Move (jump)
      x += cdx;
      y += cdy;
      afterMove = true;
      jumpCount++;
    } else if (ctrl === 0x01) {
      // Color change (x/y bytes consumed but ignored)
      colorIdx++;
      afterMove = true;
    } else if (ctrl === 0x10) {
      break; // End
    }
    // All other ctrl codes: break
    else { break; }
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
