import AsyncStorage from '@react-native-async-storage/async-storage';
import { deleteThumbnail } from '../utils/ThumbnailGenerator';

const STORAGE_KEY = '@StitchLens:recentFiles';
const MAX_RECENT = 20;

export interface RecentFile {
  id: string;
  fileName: string;
  fileUri: string;
  stitchCount: number;
  colorCount: number;
  widthMm: number;
  heightMm: number;
  threadColors: string[];
  thumbnailPath: string | null;  // absolute path to cached PNG file
  openedAt: string;
}

export function makeRecentFileId(): string {
  return `rf_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function saveRecentFile(
  id: string,
  fileName: string,
  fileUri: string,
  stitchCount: number,
  colorCount: number,
  widthMm: number,
  heightMm: number,
  colors: string[],
  thumbnailPath: string | null,
): Promise<void> {
  try {
    const existing = await loadRecentFiles();

    // If this URI was already saved, clean up its old thumbnail first
    const old = existing.find(f => f.fileUri === fileUri);
    if (old && old.id !== id) {
      await deleteThumbnail(old.id);
    }

    const deduped = existing.filter(f => f.fileUri !== fileUri);

    const record: RecentFile = {
      id,
      fileName,
      fileUri,
      stitchCount,
      colorCount,
      widthMm,
      heightMm,
      threadColors: colors.slice(0, 12),
      thumbnailPath,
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
  // Clean up the PNG file from cache too
  await deleteThumbnail(id);

  const files = await loadRecentFiles();
  const updated = files.filter(f => f.id !== id);
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  return updated;
}
