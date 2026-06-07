import { BinaryReader } from './binaryReader';
import type { ColorThread, DstParseResult } from './dstParser';

// SEW thread palette (79 entries, index 0-78) from pyembroidery EmbThreadSew.py
const SEW_PALETTE: number[] = [
  0x000000,0x000000,0xffffff,0xffff17,0xfaa060,0x5c7649,0x40c030,0x65c2c8,
  0xac80be,0xf5bccb,0xff0000,0xc08000,0x0000f0,0xe4c35d,0xa52a2a,0xd5b0d4,
  0xfcf294,0xf0d0c0,0xffc000,0xc9a480,0x9b3d4b,0xa0b8cc,0x7fc21c,0xb9b9b9,
  0xa0a0a0,0x98d6bd,0xb8f0f0,0x368ba0,0x4f83ab,0x386a91,0x00206b,0xe5c5ca,
  0xf9676b,0xe3311f,0xe2a188,0xb59474,0xe4cf99,0xe1cb00,0xe1add4,0xc3007e,
  0x80004b,0xa060b0,0xc04020,0xcae0c0,0x899856,0x00aa00,0x218a21,0x5dae94,
  0x4cbf8f,0x007772,0x707070,0xf2ffff,0xb15818,0xcb8a07,0xf7927b,0x98692d,
  0xa27148,0x7b554a,0x4f3946,0x523a97,0x0000a0,0x0096de,0xb2dd53,0xfa8fbb,
  0xde649e,0xb55066,0x5e5747,0x4c881f,0xe4dc79,0xcb8a1a,0xc6aa42,0xecb02c,
  0xf88040,0xffe505,0xfa7a7a,0x6be000,0x386cae,0xd0bab0,0xe3be81,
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
      y += dy;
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
      y += cy > 127 ? cy - 256 : cy;
      afterMove = true;
      jumpCount++;
    } else if (ctrl === 0x10) {
      // Stitch with extra delta encoding
      x += cx > 127 ? cx - 256 : cx;
      y += cy > 127 ? cy - 256 : cy;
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
