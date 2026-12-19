import { File } from 'expo-file-system';
import { Platform } from 'react-native';

import { BackupError } from './backup';

/** Ten years of heavy use is under 20 MB. Reading something huge would crash the app. */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

type Picked = { size: number; text: () => Promise<string> };

/** Let the user choose a file and return its text, or null if they went back. */
export async function pickTextFile(): Promise<string | null> {
  const file = Platform.OS === 'web' ? await pickOnWeb() : await pickOnPhone();
  if (!file) {
    return null;
  }
  if (file.size > MAX_BACKUP_BYTES) {
    throw new BackupError('This file is too big to be a Pitaka backup.');
  }
  return file.text();
}

async function pickOnPhone(): Promise<Picked | null> {
  // Any type: many apps hand over a .json file without saying that it is one.
  const picked = await File.pickFileAsync({ mimeTypes: '*/*' });
  return picked.canceled ? null : picked.result;
}

function pickOnWeb(): Promise<Picked | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.onchange = () => resolve(input.files?.[0] ?? null);
    input.oncancel = () => resolve(null);
    input.click();
  });
}
