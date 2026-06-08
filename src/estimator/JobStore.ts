import AsyncStorage from '@react-native-async-storage/async-storage';
import type { JobRecord } from '../types/estimator';

const JOBS_KEY = 'stitchlens_jobs';

async function readAll(): Promise<JobRecord[]> {
  try {
    const raw = await AsyncStorage.getItem(JOBS_KEY);
    return raw ? (JSON.parse(raw) as JobRecord[]) : [];
  } catch {
    return [];
  }
}

async function writeAll(records: JobRecord[]): Promise<void> {
  await AsyncStorage.setItem(JOBS_KEY, JSON.stringify(records));
}

export async function saveJob(record: JobRecord): Promise<void> {
  const existing = await readAll();
  // Newest first — prepend rather than append
  await writeAll([record, ...existing]);
}

export async function loadJobs(): Promise<JobRecord[]> {
  return readAll();
}

// Returns the updated list after deletion — caller decides what to show
export async function deleteJob(id: string): Promise<JobRecord[]> {
  const existing = await readAll();
  const updated = existing.filter(r => r.id !== id);
  await writeAll(updated);
  return updated;
}

export async function exportJobsAsJson(): Promise<string> {
  const records = await readAll();
  return JSON.stringify(records, null, 2);
}

// Generates a unique id from the current timestamp
export function makeJobId(): string {
  return `job_${Date.now()}`;
}
