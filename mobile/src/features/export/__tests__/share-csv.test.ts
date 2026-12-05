import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import { shareCsv } from '../share-csv';

const mockCreate = jest.fn();
const mockWrite = jest.fn();

jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache/' },
  File: jest.fn().mockImplementation((dir: string, name: string) => ({
    uri: `${dir}${name}`,
    create: (...args: unknown[]) => mockCreate(...args),
    write: (...args: unknown[]) => mockWrite(...args),
  })),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn().mockResolvedValue(undefined),
}));

const isAvailable = Sharing.isAvailableAsync as jest.Mock;
const share = Sharing.shareAsync as jest.Mock;

beforeEach(() => {
  jest.clearAllMocks();
});

describe('shareCsv (native)', () => {
  it('writes the CSV text and shares the file as text/csv', async () => {
    isAvailable.mockResolvedValue(true);

    await shareCsv('pitaka-test.csv', 'date,type\r\n');

    expect(File).toHaveBeenCalledWith('file:///cache/', 'pitaka-test.csv');
    expect(mockCreate).toHaveBeenCalledWith({ overwrite: true });
    expect(mockWrite).toHaveBeenCalledWith('date,type\r\n');
    expect(share).toHaveBeenCalledWith('file:///cache/pitaka-test.csv', {
      mimeType: 'text/csv',
      UTI: 'public.comma-separated-values-text',
      dialogTitle: 'Export transactions',
    });
  });

  it('refuses cleanly when sharing is unavailable, writing and sharing nothing', async () => {
    isAvailable.mockResolvedValue(false);

    await expect(shareCsv('pitaka-test.csv', 'x')).rejects.toThrow(/not available/i);

    expect(mockCreate).not.toHaveBeenCalled();
    expect(mockWrite).not.toHaveBeenCalled();
    expect(share).not.toHaveBeenCalled();
  });
});
