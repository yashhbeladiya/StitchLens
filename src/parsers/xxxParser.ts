import { BinaryReader } from './binaryReader';
import type { ColorThread, DstParseResult } from './dstParser';

function toHex(rgb: number): string {
  return '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
}
function signed8(b: number): number { return b > 127 ? b - 256 : b; }
function signed16(v: number): number {
  const u = v & 0xffff;
  return u > 32767 ? u - 65536 : u;
}

export function parseXxx(data: Uint8Array): DstParseResult {
  const r = new BinaryReader(data);

  r.skip(0x27);
  const numColors = r.readU16LE();

  r.seek(0x100);

  const threads: ColorThread[] = [{ colorIndex: 0, stitches: [] }];
  let colorIdx = 0;
  let x = 0, y = 0;
  let afterMove = true;
  let stitchCount = 0, jumpCount = 0;

  while (r.remaining() >= 2) {
    const b1 = r.readU8();

    if (b1 === 0x7d || b1 === 0x7e) {
      // Extended move (4 bytes total: already read b1, need 4 more bytes for x+y)
      if (r.remaining() < 4) { break; }
      const mx = r.readU16LE();
      const my = r.readU16LE();
      x += signed16(mx);
      y -= signed16(my);
      afterMove = true;
      jumpCount++;
      continue;
    }

    if (r.remaining() < 1) { break; }
    const b2 = r.readU8();

    if (b1 !== 0x7f) {
      // Normal stitch
      x += signed8(b1);
      y -= signed8(b2);
      const thr = threads[colorIdx] ?? threads[threads.length - 1];
      if (thr) {
        thr.stitches.push({ x, y, isMove: afterMove });
        afterMove = false;
        stitchCount++;
      }
      continue;
    }

    // Control: b1==0x7F, b2=ctrl, followed by 2 more bytes
    if (r.remaining() < 2) { break; }
    const b3 = r.readU8();
    const b4 = r.readU8();

    if (b2 === 0x01) {
      // Move
      x += signed8(b3);
      y -= signed8(b4);
      afterMove = true;
      jumpCount++;
    } else if (b2 === 0x03) {
      // Trim + optional move
      afterMove = true;
      const cx = signed8(b3);
      const cy = -signed8(b4);
      if (cx !== 0 || cy !== 0) {
        x += cx;
        y += cy;
      }
      jumpCount++;
    } else if (b2 === 0x08 || (b2 >= 0x0a && b2 <= 0x17)) {
      // Color change
      colorIdx++;
      while (threads.length <= colorIdx) {
        threads.push({ colorIndex: threads.length, stitches: [] });
      }
      afterMove = true;
    } else if (b2 === 0x7f || b2 === 0x18) {
      break; // End
    }
  }

  // After stitches, thread colors are at end of file: skip 2 bytes then numColors × uint32BE
  try {
    r.skip(2);
    for (let i = 0; i < numColors && i < threads.length; i++) {
      if (r.remaining() < 4) { break; }
      const rgb = r.readU32BE() & 0xffffff;
      const thr = threads[i];
      if (thr) { thr.hexColor = toHex(rgb); }
    }
  } catch { /* ignore — stitches already parsed */ }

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
