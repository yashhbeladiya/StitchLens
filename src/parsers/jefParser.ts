import { BinaryReader } from './binaryReader';
import type { ColorThread, DstParseResult } from './dstParser';

// JEF thread palette (79 entries) from pyembroidery EmbThreadJef.py
const JEF_PALETTE: number[] = [
  0x000000,0x000000,0xffffff,0xffff16,0xffc600,0xff9000,0xff6e00,0xff0000,
  0xe80000,0xce0000,0xb20000,0x970000,0xff6888,0xff2050,0xe4004c,0xce0048,
  0xb20044,0x970040,0xff80b4,0xff44a0,0xe0008e,0xce007a,0xb20066,0x980052,
  0xff96ff,0xff60ff,0xd400e0,0xb200c8,0x9400b0,0x780098,0xcca3ff,0xbb7fff,
  0x9636ff,0x7700dd,0x6000bb,0x4a0099,0x3395ff,0x0062ff,0x004dd6,0x003cac,
  0x002c80,0x001c54,0x4dffff,0x12bfff,0x009ee0,0x007ec0,0x006099,0x004472,
  0x81ff95,0x40ff5e,0x00c824,0x00a318,0x00840e,0x006606,0x94ff73,0x60ff33,
  0x22e400,0x14c000,0x08a000,0x038000,0xffff80,0xffff00,0xe0e000,0xc8c800,
  0xb0b000,0x989800,0x808000,0x686800,0xffbb80,0xff8c2e,0xe06400,0xc85000,
  0xb04000,0x983200,0x482200,0x340e00,0x200000,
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
      y -= dy; // JEF negates Y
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
      y -= cdy;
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
