import fs from 'fs';
import path from 'path';
import { NowStateSchema, type NowState } from './schemas';
import { dropNulls } from './utils';

const NOW_FILE_PATH = path.join(process.cwd(), 'src', 'content', 'now.json');

const DEFAULT_NOW: NowState = NowStateSchema.parse({});

/**
 * Safely reads and validates the "Şu Sıralar" (Now) state from now.json with Zod.
 * Never throws or breaks build if the file is missing or invalid.
 */
export async function getNowData(): Promise<NowState> {
  try {
    if (!fs.existsSync(NOW_FILE_PATH)) {
      return DEFAULT_NOW;
    }

    const raw = fs.readFileSync(NOW_FILE_PATH, 'utf8');
    if (!raw.trim()) {
      return DEFAULT_NOW;
    }

    const validated = NowStateSchema.safeParse(dropNulls(JSON.parse(raw)));
    if (validated.success) {
      return validated.data;
    }

    console.warn('now.json Zod validation warning, using fallback defaults:', validated.error);
    return DEFAULT_NOW;
  } catch (error) {
    console.error('Failed to read now.json:', error);
    return DEFAULT_NOW;
  }
}
