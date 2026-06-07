import { BinaryReader } from './binaryReader';
import type { ColorThread, DstParseResult } from './dstParser';

// HUS thread palette (29 entries) from pyembroidery EmbThreadHus.py
const HUS_PALETTE: number[] = [
  0,231,50688,16711680,8650884,16776960,8684676,8684775,65412,16743217,
  16747685,8671744,16777215,132,33792,8060928,16737156,5384530,16711935,
  16768512,16777116,5395026,14079702,16732680,16751706,16732853,16762590,
  5386496,11904388,
];

function toHex(rgb: number): string {
  return '#' + (rgb & 0xffffff).toString(16).padStart(6, '0');
}

// ─── Huffman + LZ77 decompressor ported from pyembroidery EmbCompress.py ───

class Huffman {
  defaultValue: number;
  lengths: number[];
  table: number[] | null = null;
  tableWidth = 0;

  constructor(lengths: number[] = [], defaultValue = 0) {
    this.defaultValue = defaultValue;
    this.lengths = lengths;
  }

  buildTable(): void {
    this.tableWidth = Math.max(...this.lengths);
    this.table = [];
    let size = 1 << this.tableWidth;
    for (let bitLen = 1; bitLen <= this.tableWidth; bitLen++) {
      size /= 2;
      for (let idx = 0; idx < this.lengths.length; idx++) {
        if (this.lengths[idx] === bitLen) {
          for (let k = 0; k < Math.floor(size); k++) {
            this.table.push(idx);
          }
        }
      }
    }
  }

  lookup(byteLookup: number): [number, number] {
    if (this.table === null) { return [this.defaultValue, 0]; }
    const v = this.table[byteLookup >>> (16 - this.tableWidth)] ?? this.defaultValue;
    return [v, this.lengths[v] ?? 0];
  }
}

class EmbCompress {
  private inputData: Uint8Array = new Uint8Array(0);
  private bitPos = 0;
  private blockElements = -1;
  private charHuffman: Huffman = new Huffman([], 0);
  private distHuffman: Huffman = new Huffman([], 0);

  private getBits(startBit: number, length: number): number {
    const endBit = startBit + length - 1;
    const startByte = Math.floor(startBit / 8);
    const endByte = Math.floor(endBit / 8);
    let value = 0;
    for (let i = startByte; i <= endByte; i++) {
      value = (value << 8) | (this.inputData[i] ?? 0);
    }
    const unusedRight = (8 - ((endBit + 1) % 8)) % 8;
    const mask = (1 << length) - 1;
    return (value >>> unusedRight) & mask;
  }

  private pop(count: number): number {
    const v = this.getBits(this.bitPos, count);
    this.bitPos += count;
    return v;
  }

  private peek(count: number): number {
    return this.getBits(this.bitPos, count);
  }

  private readVariableLength(): number {
    let m = this.pop(3);
    if (m !== 7) { return m; }
    for (let q = 0; q < 13; q++) {
      if (this.pop(1) === 1) { m++; } else { break; }
    }
    return m;
  }

  private loadCharLengthHuffman(): Huffman {
    const count = this.pop(5);
    if (count === 0) {
      return new Huffman([], this.pop(5));
    }
    const lengths = new Array<number>(count).fill(0);
    let index = 0;
    while (index < count) {
      if (index === 3) { index += this.pop(2); }
      if (index < count) {
        lengths[index] = this.readVariableLength();
        index++;
      }
    }
    const h = new Huffman(lengths, 8);
    h.buildTable();
    return h;
  }

  private loadCharHuffman(lenHuffman: Huffman): Huffman {
    const count = this.pop(9);
    if (count === 0) {
      return new Huffman([], this.pop(9));
    }
    const lengths = new Array<number>(count).fill(0);
    let index = 0;
    while (index < count) {
      const [c, l] = lenHuffman.lookup(this.peek(16));
      this.bitPos += l;
      if (c === 0) {
        index += 1;
      } else if (c === 1) {
        index += 3 + this.pop(4);
      } else if (c === 2) {
        index += 20 + this.pop(9);
      } else {
        lengths[index] = c - 2;
        index++;
      }
    }
    const h = new Huffman(lengths);
    h.buildTable();
    return h;
  }

  private loadDistHuffman(): Huffman {
    const count = this.pop(5);
    if (count === 0) {
      return new Huffman([], this.pop(5));
    }
    const lengths = new Array<number>(count).fill(0);
    for (let i = 0; i < count; i++) {
      lengths[i] = this.readVariableLength();
    }
    const h = new Huffman(lengths);
    h.buildTable();
    return h;
  }

  private loadBlock(): void {
    this.blockElements = this.pop(16);
    const lenHuffman = this.loadCharLengthHuffman();
    this.charHuffman = this.loadCharHuffman(lenHuffman);
    this.distHuffman = this.loadDistHuffman();
  }

  private getToken(): number {
    if (this.blockElements <= 0) { this.loadBlock(); }
    this.blockElements--;
    const [v, l] = this.charHuffman.lookup(this.peek(16));
    this.bitPos += l;
    return v;
  }

  private getPosition(): number {
    const [v, l] = this.distHuffman.lookup(this.peek(16));
    this.bitPos += l;
    if (v === 0) { return 0; }
    const bits = v - 1;
    return (1 << bits) + this.pop(bits);
  }

  decompress(input: Uint8Array, maxSize?: number): number[] {
    this.inputData = input;
    this.bitPos = 0;
    this.blockElements = -1;
    const output: number[] = [];
    const bitsTotal = input.length * 8;

    while (this.bitPos < bitsTotal && (maxSize === undefined || output.length <= maxSize)) {
      const character = this.getToken();
      if (character <= 255) {
        output.push(character);
      } else if (character === 510) {
        break;
      } else {
        const length = character - 253;
        const back = this.getPosition() + 1;
        const pos = output.length - back;
        if (back > length) {
          for (let k = pos; k < pos + length; k++) {
            output.push(output[k] ?? 0);
          }
        } else {
          for (let k = pos; k < pos + length; k++) {
            output.push(output[k] ?? 0);
          }
        }
      }
    }
    return output;
  }
}

export function parseHus(data: Uint8Array): DstParseResult {
  const r = new BinaryReader(data);

  r.skip(4);                          // magic
  const numStitches = r.readU32LE();
  const numColors   = r.readU32LE();
  r.skip(8);                          // extend bounds (4× int16)
  const commandOffset = r.readU32LE();
  const xOffset       = r.readU32LE();
  const yOffset       = r.readU32LE();
  r.skip(8);                          // string + unknown_16
  r.skip(2);                          // unknown_16

  const threads: ColorThread[] = [];
  for (let i = 0; i < numColors; i++) {
    if (r.remaining() < 2) { break; }
    const idx = r.readU16LE();
    threads.push({
      colorIndex: i,
      hexColor: toHex(HUS_PALETTE[idx % HUS_PALETTE.length] ?? 0),
      stitches: [],
    });
  }
  if (threads.length === 0) {
    threads.push({ colorIndex: 0, stitches: [] });
  }

  const cmdCompressed  = data.slice(commandOffset, xOffset);
  const xCompressed    = data.slice(xOffset, yOffset);
  const yCompressed    = data.slice(yOffset);

  const dec = new EmbCompress();
  const cmdData = dec.decompress(cmdCompressed, numStitches);
  const xData   = new EmbCompress().decompress(xCompressed, numStitches);
  const yData   = new EmbCompress().decompress(yCompressed, numStitches);

  const total = Math.min(cmdData.length, xData.length, yData.length);

  let cx = 0, cy = 0;
  let colorIdx = 0;
  let afterMove = true;
  let stitchCount = 0, jumpCount = 0;

  for (let i = 0; i < total; i++) {
    const cmd = cmdData[i]!;
    const rawX = xData[i]!;
    const rawY = yData[i]!;
    const dx = rawX > 127 ? rawX - 256 : rawX;
    const dy = rawY > 127 ? rawY - 256 : rawY;
    cx += dx;
    cy -= dy; // HUS negates Y

    if (cmd === 0x80) {
      // Stitch
      const thr = threads[colorIdx] ?? threads[threads.length - 1];
      if (thr) {
        thr.stitches.push({ x: cx, y: cy, isMove: afterMove });
        afterMove = false;
        stitchCount++;
      }
    } else if (cmd === 0x81) {
      // Jump/move
      afterMove = true;
      jumpCount++;
    } else if (cmd === 0x84) {
      // Color change
      colorIdx++;
      while (threads.length <= colorIdx) {
        threads.push({ colorIndex: threads.length, stitches: [] });
      }
      afterMove = true;
    } else if (cmd === 0x88) {
      // Trim
      if (dx !== 0 || dy !== 0) { /* position already updated */ }
      afterMove = true;
      jumpCount++;
    } else if (cmd === 0x90) {
      break;
    } else {
      break;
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
