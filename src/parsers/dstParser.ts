// Tajima DST embroidery format parser.
// Bit encoding verified against pyembroidery (EmbroidePy/pyembroidery on GitHub)
// and manthrax/dst-format (JavaScript reference implementation).
// All coordinates are in units of 0.1 mm.

export interface DstMetadata {
  designName: string;
  stitchCount: number;
  colorChangeCount: number;
  widthMm: number;
  heightMm: number;
  jumpCount: number;
}

export interface Stitch {
  x: number;
  y: number;
  isMove: boolean;
}

export interface ColorThread {
  colorIndex: number;
  hexColor?: string; // actual RGB hex from file (multi-color formats); undefined → use palette
  stitches: Stitch[];
}

export interface DstParseResult {
  metadata: DstMetadata;
  threads: ColorThread[];
}

const HEADER_SIZE = 512;

// --- Header parsing ---

function extractField(headerText: string, label: string): string {
  const idx = headerText.indexOf(label);
  if (idx === -1) { return ''; }
  const start = idx + label.length;
  const end = headerText.indexOf('\r', start);
  return (end === -1 ? headerText.slice(start) : headerText.slice(start, end)).trim();
}

function extractInt(headerText: string, label: string): number {
  return parseInt(extractField(headerText, label), 10) || 0;
}

function parseHeader(data: Uint8Array): Omit<DstMetadata, 'jumpCount'> {
  const headerText = Array.from(data.slice(0, HEADER_SIZE))
    .map(b => String.fromCharCode(b))
    .join('');

  const posX = extractInt(headerText, '+X:');
  const negX = extractInt(headerText, '-X:');
  const posY = extractInt(headerText, '+Y:');
  const negY = extractInt(headerText, '-Y:');

  return {
    designName: extractField(headerText, 'LA:'),
    stitchCount: extractInt(headerText, 'ST:'),
    colorChangeCount: extractInt(headerText, 'CO:'),
    widthMm: Math.round((posX + negX) / 10),
    heightMm: Math.round((posY + negY) / 10),
  };
}

// --- Stitch record decoding ---
// Source: pyembroidery DstReader.py + DstWriter.py (EmbroidePy/pyembroidery)
//
// Each 3-byte record encodes dx, dy, and a stitch type.
//
// X bits come from the LOWER nibble area of bytes 0 and 1, plus bits 2-3 of byte 2.
// Y bits come from the UPPER nibble area of bytes 0 and 1, plus bits 4-5 of byte 2.
//
// Byte 0:  bit0=X+1  bit1=X-1  bit2=X+9  bit3=X-9
//          bit4=Y-9  bit5=Y+9  bit6=Y-1  bit7=Y+1
//
// Byte 1:  bit0=X+3  bit1=X-3  bit2=X+27 bit3=X-27
//          bit4=Y-27 bit5=Y+27 bit6=Y-3  bit7=Y+3
//
// Byte 2:  bit2=X+81 bit3=X-81 bit4=Y-81 bit5=Y+81
//          bit6=COLOR_CHANGE  bit7=JUMP
//
// Type byte2 patterns (bits 0,1 are always set for stitch/jump records):
//   END          : (b2 & 0xF3) === 0xF3   → 0xF3
//   COLOR_CHANGE : (b2 & 0xC3) === 0xC3   → 0xC3
//   JUMP         : (b2 & 0x83) === 0x83   → 0x83
//   STITCH       : everything else

type StitchType = 'STITCH' | 'JUMP' | 'COLOR_CHANGE' | 'END';

interface DecodedRecord {
  dx: number;
  dy: number;
  type: StitchType;
}

function decodeRecord(b0: number, b1: number, b2: number): DecodedRecord {
  // END: bits 7,6,5,4,1,0 all set (bits 2,3 are X position bits, masked out)
  if ((b2 & 0b11110011) === 0b11110011) {
    return { dx: 0, dy: 0, type: 'END' };
  }

  let type: StitchType;
  if ((b2 & 0b11000011) === 0b11000011) {
    type = 'COLOR_CHANGE';
  } else if ((b2 & 0b10000011) === 0b10000011) {
    type = 'JUMP';
  } else {
    type = 'STITCH';
  }

  // --- X decoding ---
  let dx = 0;
  if (b0 & 0x01) { dx += 1; }
  if (b0 & 0x02) { dx -= 1; }
  if (b0 & 0x04) { dx += 9; }
  if (b0 & 0x08) { dx -= 9; }
  if (b1 & 0x01) { dx += 3; }
  if (b1 & 0x02) { dx -= 3; }
  if (b1 & 0x04) { dx += 27; }
  if (b1 & 0x08) { dx -= 27; }
  if (b2 & 0x04) { dx += 81; }
  if (b2 & 0x08) { dx -= 81; }

  // --- Y decoding ---
  // Note: the sign pairs are inverted vs X — bit4 is NEGATIVE, bit5 is POSITIVE
  let dy = 0;
  if (b0 & 0x10) { dy -= 9; }
  if (b0 & 0x20) { dy += 9; }
  if (b0 & 0x40) { dy -= 1; }
  if (b0 & 0x80) { dy += 1; }
  if (b1 & 0x10) { dy -= 27; }
  if (b1 & 0x20) { dy += 27; }
  if (b1 & 0x40) { dy -= 3; }
  if (b1 & 0x80) { dy += 3; }
  if (b2 & 0x10) { dy -= 81; }
  if (b2 & 0x20) { dy += 81; }

  return { dx, dy, type };
}

// --- Main parser ---

export function parseDst(data: Uint8Array): DstParseResult {
  const headerInfo = parseHeader(data);

  const threads: ColorThread[] = [];
  let currentThread: ColorThread = { colorIndex: 0, stitches: [] };
  threads.push(currentThread);

  let x = 0;
  let y = 0;
  let jumpCount = 0;
  let actualStitchCount = 0;
  let afterJump = true;

  for (let i = HEADER_SIZE; i + 2 < data.length; i += 3) {
    const record = decodeRecord(data[i], data[i + 1], data[i + 2]);

    if (record.type === 'END') {
      break;
    }

    x += record.dx;
    y += record.dy;

    if (record.type === 'JUMP') {
      jumpCount++;
      afterJump = true;
    } else if (record.type === 'COLOR_CHANGE') {
      currentThread = { colorIndex: currentThread.colorIndex + 1, stitches: [] };
      threads.push(currentThread);
      afterJump = true;
    } else {
      currentThread.stitches.push({ x, y, isMove: afterJump });
      afterJump = false;
      actualStitchCount++;
    }
  }

  return {
    metadata: {
      ...headerInfo,
      stitchCount: headerInfo.stitchCount || actualStitchCount,
      jumpCount,
    },
    threads,
  };
}
