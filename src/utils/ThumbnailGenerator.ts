/**
 * Generates a 160×120 PNG thumbnail from embroidery stitch data.
 *
 * Each sampled stitch segment (prev→curr) is drawn as its own independent
 * Bresenham line. Real stitches are only 2–6 px long at thumbnail scale,
 * so there are no garbled diagonals. 5 000 segments gives a light, readable
 * embroidery-stitch look without flooding the canvas.
 *
 * Pure-JS — CRC-32 + deflate stored blocks. No native library needed.
 */

import RNFS from 'react-native-fs';
import type { ColorThread } from '../parsers/dstParser';

// ── CRC-32 ──────────────────────────────────────────────────────────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) { c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; }
    t[n] = c;
  }
  return t;
})();

function crc32(buf: Uint8Array, from: number, to: number): number {
  let crc = 0xffffffff;
  for (let i = from; i < to; i++) { crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8); }
  return (crc ^ 0xffffffff) >>> 0;
}

// ── Byte helpers ─────────────────────────────────────────────────────────────

function u32BE(v: number): Uint8Array {
  return new Uint8Array([(v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff]);
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const total = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(total);
  let off = 0;
  for (const a of arrays) { out.set(a, off); off += a.length; }
  return out;
}

// ── PNG chunk ────────────────────────────────────────────────────────────────

function pngChunk(type: string, data: Uint8Array): Uint8Array {
  const tb = new Uint8Array(4);
  for (let i = 0; i < 4; i++) { tb[i] = type.charCodeAt(i); }
  const body = concat(tb, data);
  return concat(u32BE(data.length), body, u32BE(crc32(body, 0, body.length)));
}

// ── Deflate stored + zlib framing ────────────────────────────────────────────

function deflateStored(data: Uint8Array): Uint8Array {
  const BS = 65535;
  const nb = Math.max(1, Math.ceil(data.length / BS));
  const out = new Uint8Array(2 + nb * 5 + data.length + 4);
  let p = 0;
  out[p++] = 0x08; out[p++] = 0x1d; // zlib header (CM=8, FCHECK=29)
  for (let b = 0; b < nb; b++) {
    const s = b * BS, e = Math.min(s + BS, data.length), bl = e - s, nl = (~bl) & 0xffff;
    out[p++] = b === nb - 1 ? 1 : 0;
    out[p++] = bl & 0xff; out[p++] = (bl >> 8) & 0xff;
    out[p++] = nl & 0xff; out[p++] = (nl >> 8) & 0xff;
    out.set(data.subarray(s, e), p); p += bl;
  }
  let s1 = 1, s2 = 0;
  for (let i = 0; i < data.length; i++) { s1 = (s1 + data[i]) % 65521; s2 = (s2 + s1) % 65521; }
  const a = ((s2 << 16) | s1) >>> 0;
  out[p++] = (a >>> 24) & 0xff; out[p++] = (a >>> 16) & 0xff;
  out[p++] = (a >>> 8)  & 0xff; out[p++] = a & 0xff;
  return out.subarray(0, p);
}

// ── PNG encoder (RGB 8-bit, no interlace) ────────────────────────────────────

function encodePng(rgb: Uint8Array, w: number, h: number): Uint8Array {
  const row = w * 3;
  const filt = new Uint8Array(h * (1 + row));
  for (let y = 0; y < h; y++) {
    filt.set(rgb.subarray(y * row, (y + 1) * row), y * (1 + row) + 1);
  }
  const ihdr = concat(u32BE(w), u32BE(h), new Uint8Array([8, 2, 0, 0, 0]));
  return concat(
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateStored(filt)),
    pngChunk('IEND', new Uint8Array(0)),
  );
}

// ── Pixel drawing ────────────────────────────────────────────────────────────

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16) || 0, parseInt(h.slice(2, 4), 16) || 0, parseInt(h.slice(4, 6), 16) || 0];
}

function setPixel(buf: Uint8Array, w: number, h: number, x: number, y: number, r: number, g: number, b: number) {
  if (x < 0 || y < 0 || x >= w || y >= h) { return; }
  const i = (y * w + x) * 3;
  buf[i] = r; buf[i + 1] = g; buf[i + 2] = b;
}

// Bresenham integer line — each call draws ONE independent stitch segment.
// Because real stitches are only 2–6 px long, no diagonal artefacts appear.
function drawSegment(
  buf: Uint8Array, w: number, h: number,
  x0f: number, y0f: number, x1f: number, y1f: number,
  r: number, g: number, b: number,
) {
  let x0 = Math.round(x0f), y0 = Math.round(y0f);
  const x1 = Math.round(x1f), y1 = Math.round(y1f);
  const dx =  Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
  const dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    setPixel(buf, w, h, x0, y0, r, g, b);
    if (x0 === x1 && y0 === y1) { break; }
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

// ── Hermes-safe base64 ───────────────────────────────────────────────────────

function toBase64(bytes: Uint8Array): string {
  const CHUNK = 1020; // multiple of 3 — no padding boundary issues
  let out = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    const sl = bytes.subarray(i, Math.min(i + CHUNK, bytes.length));
    let bin = '';
    for (let j = 0; j < sl.length; j++) { bin += String.fromCharCode(sl[j]); }
    out += btoa(bin);
  }
  return out;
}

// ── Public API ───────────────────────────────────────────────────────────────

const THUMB_W = 160;
const THUMB_H = 120;
const THUMB_DIR = `${RNFS.CachesDirectoryPath}/stitchlens_thumbs`;

// How many stitch segments to draw. Each real stitch is ~2–6 px at thumbnail
// scale, so 4 000 short independent lines gives a light, embroidery-stitch
// appearance without flooding the canvas.
const TARGET_SEGS = 5_000;

export async function ensureThumbDir(): Promise<void> {
  if (!(await RNFS.exists(THUMB_DIR))) { await RNFS.mkdir(THUMB_DIR); }
}

/**
 * Renders embroidery stitch data as a 160×120 PNG.
 *
 * Pass 1 — iterate stitches to count segments + find design bounds.
 * Pass 2 — sample every Nth consecutive pair (prev→curr) and draw each as
 *           an independent Bresenham line. Sampling is uniform across all
 *           threads so colour distribution stays representative.
 *
 * Returns the absolute path to the written PNG, or null on failure.
 */
export async function generateThumbnail(
  fileId: string,
  threads: ColorThread[],
  colors: string[],
): Promise<string | null> {
  try {
    await ensureThumbDir();

    // ── Pass 1: count drawable segments + bounding box ─────────────────────
    let totalSegs = 0;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;

    for (const thread of threads) {
      const { stitches } = thread;
      for (let i = 1; i < stitches.length; i++) {
        const prev = stitches[i - 1], curr = stitches[i];
        if (curr.isMove || prev.isMove) { continue; }
        totalSegs++;
        if (prev.x < minX) { minX = prev.x; } if (prev.x > maxX) { maxX = prev.x; }
        if (prev.y < minY) { minY = prev.y; } if (prev.y > maxY) { maxY = prev.y; }
        if (curr.x < minX) { minX = curr.x; } if (curr.x > maxX) { maxX = curr.x; }
        if (curr.y < minY) { minY = curr.y; } if (curr.y > maxY) { maxY = curr.y; }
      }
    }

    if (totalSegs === 0) { return null; }

    // ── Coordinate transform: design → thumbnail pixels ────────────────────
    const PAD   = 8;
    const drawW = THUMB_W - PAD * 2;
    const drawH = THUMB_H - PAD * 2;
    const scale = Math.min(drawW / (maxX - minX || 1), drawH / (maxY - minY || 1));
    const offX  = PAD + (drawW - (maxX - minX) * scale) / 2;
    const offY  = PAD + (drawH - (maxY - minY) * scale) / 2;
    const tx = (v: number) => offX + (v - minX) * scale;
    const ty = (v: number) => offY + (v - minY) * scale;

    // ── Pass 2: sample + draw each segment as an independent line ──────────
    const step = Math.max(1, Math.floor(totalSegs / TARGET_SEGS));
    const pixels = new Uint8Array(THUMB_W * THUMB_H * 3).fill(255); // white bg
    let count = 0;

    for (let ti = 0; ti < threads.length; ti++) {
      const [r, g, b] = hexToRgb(colors[ti] ?? '#888888');
      const { stitches } = threads[ti];
      for (let i = 1; i < stitches.length; i++) {
        const prev = stitches[i - 1], curr = stitches[i];
        if (curr.isMove || prev.isMove) { continue; }
        count++;
        if (count % step !== 0) { continue; }
        // Draw this actual stitch — prev→curr is only 2–6 px long, never diagonal.
        drawSegment(pixels, THUMB_W, THUMB_H, tx(prev.x), ty(prev.y), tx(curr.x), ty(curr.y), r, g, b);
      }
    }

    // ── Encode + write ─────────────────────────────────────────────────────
    const pngBytes = encodePng(pixels, THUMB_W, THUMB_H);
    const filePath = `${THUMB_DIR}/${fileId}.png`;
    await RNFS.writeFile(filePath, toBase64(pngBytes), 'base64');
    return filePath;
  } catch {
    return null;
  }
}

export async function deleteThumbnail(fileId: string): Promise<void> {
  try {
    const p = `${THUMB_DIR}/${fileId}.png`;
    if (await RNFS.exists(p)) { await RNFS.unlink(p); }
  } catch {
    // non-fatal
  }
}
