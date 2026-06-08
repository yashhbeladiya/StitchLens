import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ColorThread } from '../parsers/dstParser';

const STORAGE_KEY = '@StitchLens:recentFiles';
const MAX_RECENT = 20;
const MAX_THUMB_SEGMENTS = 500;  // how many actual stitch lines to store

// A stitch segment = one actual thread line from point A to point B.
// Storing pairs instead of individual points means MiniCanvas can draw each
// segment independently — no garbled lines between unrelated points.
export interface ThumbnailSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
}

export interface RecentFile {
  id: string;
  fileName: string;
  fileUri: string;
  stitchCount: number;
  colorCount: number;
  widthMm: number;
  heightMm: number;
  threadColors: string[];
  thumbnail: ThumbnailSegment[];
  openedAt: string;
}

function makeId(): string {
  return `rf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildThumbnail(threads: ColorThread[], colors: string[]): ThumbnailSegment[] {
  // First, collect ALL actual stitch segments across every thread.
  // A segment is a pair of consecutive non-move stitches.
  const all: ThumbnailSegment[] = [];

  for (let ti = 0; ti < threads.length; ti++) {
    const { stitches } = threads[ti];
    const color = colors[ti] ?? '#888888';

    for (let i = 1; i < stitches.length; i++) {
      const prev = stitches[i - 1];
      const curr = stitches[i];
      // Skip jump/move stitches — those are needle-up repositions, not visible thread.
      if (curr.isMove || prev.isMove) { continue; }
      all.push({ x1: prev.x, y1: prev.y, x2: curr.x, y2: curr.y, color });
    }
  }

  if (all.length === 0) { return []; }

  // Uniform downsample to at most MAX_THUMB_SEGMENTS.
  const step = Math.max(1, Math.floor(all.length / MAX_THUMB_SEGMENTS));
  const result: ThumbnailSegment[] = [];
  for (let i = 0; i < all.length; i += step) {
    result.push(all[i]);
    if (result.length >= MAX_THUMB_SEGMENTS) { break; }
  }
  return result;
}

export async function saveRecentFile(
  fileName: string,
  fileUri: string,
  stitchCount: number,
  colorCount: number,
  widthMm: number,
  heightMm: number,
  threads: ColorThread[],
  colors: string[],
): Promise<void> {
  try {
    const existing = await loadRecentFiles();
    const deduped = existing.filter(f => f.fileUri !== fileUri);

    const record: RecentFile = {
      id: makeId(),
      fileName,
      fileUri,
      stitchCount,
      colorCount,
      widthMm,
      heightMm,
      threadColors: colors.slice(0, 12),
      thumbnail: buildThumbnail(threads, colors),
      openedAt: new Date().toISOString(),
    };

    const updated = [record, ...deduped].slice(0, MAX_RECENT);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Storage failures are non-fatal
  }
}

export async function loadRecentFiles(): Promise<RecentFile[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) { return []; }
    return JSON.parse(raw) as RecentFile[];
  } catch {
    return [];
  }
}

export async function deleteRecentFile(id: string): Promise<RecentFile[]> {
  const files = await loadRecentFiles();
  const updated = files.filter(f => f.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
}
