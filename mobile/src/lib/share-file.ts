import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

type FileKind = {
  mimeType: string;
  /** Apple's name for the file type. */
  UTI: string;
  dialogTitle: string;
};

/** Hand a text file to the user: the share sheet on a phone, a download on web. */
export async function shareTextFile(name: string, content: string, kind: FileKind): Promise<void> {
  if (Platform.OS === 'web') {
    downloadOnWeb(name, content, kind.mimeType);
    return;
  }

  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device, so the file cannot be exported.');
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  await Sharing.shareAsync(file.uri, kind);
}

function downloadOnWeb(name: string, content: string, mimeType: string): void {
  const url = URL.createObjectURL(new Blob([content], { type: `${mimeType};charset=utf-8` }));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(url);
  }
}
