// Utility for reading typed values from a Uint8Array at a cursor position.
export class BinaryReader {
  private pos = 0;
  constructor(private data: Uint8Array) {}

  get position(): number { return this.pos; }
  seek(p: number): void { this.pos = p; }
  skip(n: number): void { this.pos += n; }
  remaining(): number { return this.data.length - this.pos; }

  readU8(): number {
    return this.data[this.pos++] ?? 0;
  }
  readI8(): number {
    const v = this.readU8();
    return v > 127 ? v - 256 : v;
  }
  readU16LE(): number {
    const v = (this.data[this.pos] ?? 0) | ((this.data[this.pos + 1] ?? 0) << 8);
    this.pos += 2;
    return v;
  }
  readI16LE(): number {
    const v = this.readU16LE();
    return v > 32767 ? v - 65536 : v;
  }
  readU16BE(): number {
    const v = ((this.data[this.pos] ?? 0) << 8) | (this.data[this.pos + 1] ?? 0);
    this.pos += 2;
    return v;
  }
  readU24BE(): number {
    const v = ((this.data[this.pos] ?? 0) << 16) |
              ((this.data[this.pos + 1] ?? 0) << 8) |
              (this.data[this.pos + 2] ?? 0);
    this.pos += 3;
    return v;
  }
  readU32LE(): number {
    const v = ((this.data[this.pos] ?? 0) |
               ((this.data[this.pos + 1] ?? 0) << 8) |
               ((this.data[this.pos + 2] ?? 0) << 16) |
               ((this.data[this.pos + 3] ?? 0) << 24)) >>> 0;
    this.pos += 4;
    return v;
  }
  readI32LE(): number { return this.readU32LE() | 0; }
  readU32BE(): number {
    const v = (((this.data[this.pos] ?? 0) << 24) |
               ((this.data[this.pos + 1] ?? 0) << 16) |
               ((this.data[this.pos + 2] ?? 0) << 8) |
               (this.data[this.pos + 3] ?? 0)) >>> 0;
    this.pos += 4;
    return v;
  }
  readI32BE(): number { return this.readU32BE() | 0; }
  readString(n: number): string {
    let s = '';
    for (let i = 0; i < n; i++) { s += String.fromCharCode(this.data[this.pos + i] ?? 0); }
    this.pos += n;
    return s;
  }
  // Read a Pascal-style string: 1-byte length prefix then chars
  readPString(): string {
    const len = this.readU8();
    return this.readString(len);
  }
  // Read a BE 16-bit length-prefixed UTF-8 string
  readBELenString(): string {
    const len = this.readU16BE();
    return this.readString(len);
  }
  readBytes(n: number): Uint8Array {
    const s = this.data.slice(this.pos, this.pos + n);
    this.pos += n;
    return s;
  }
}
