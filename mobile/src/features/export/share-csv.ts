import { shareTextFile } from '@/lib/share-file';

export function shareCsv(name: string, csv: string): Promise<void> {
  return shareTextFile(name, csv, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
    dialogTitle: 'Export transactions',
  });
}
