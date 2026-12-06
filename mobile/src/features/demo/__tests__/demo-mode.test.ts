/**
 * @jest-environment node
 *
 * The switch logic with every native piece mocked. Real file deletion/reopening, the kv-store
 * flag surviving a restart and the provider remount can only be checked on a device.
 */
import {
  enterDemoMode,
  exitDemoMode,
  getDemoFlag,
  getDemoFlagAsync,
  setDemoFlag,
} from '../demo-mode';

// jest.mock calls are hoisted above the import by babel-jest; variables must start with "mock".
const mockCalls: string[] = [];
const mockStore = new Map<string, string>();
const mockFlow = { failSeed: false, deleteErrors: [] as Error[] };
const mockExpoDb = { id: 'demo-expo-db' };
const mockDb = { id: 'demo-db' };

jest.mock('@/db/client', () => ({
  closeAppDatabase: jest.fn(async () => {
    mockCalls.push('close');
  }),
  deleteDemoDatabase: jest.fn(async () => {
    mockCalls.push('delete');
    const error = mockFlow.deleteErrors.shift();
    if (error) {
      throw error;
    }
  }),
  openAppDatabase: jest.fn(async (kind: string) => {
    mockCalls.push(`open:${kind}`);
    return { db: mockDb, expoDb: mockExpoDb };
  }),
}));

jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItemSync: (key: string) => mockStore.get(key) ?? null,
    getItem: async (key: string) => mockStore.get(key) ?? null,
    setItemSync: (key: string, value: string) => {
      mockCalls.push('flag:on');
      mockStore.set(key, value);
    },
    removeItemSync: (key: string) => {
      mockCalls.push('flag:off');
      mockStore.delete(key);
    },
  },
}));

jest.mock('drizzle-orm/expo-sqlite/migrator', () => ({
  migrate: jest.fn(async () => {
    mockCalls.push('migrate');
  }),
}));

jest.mock('../../../../drizzle/migrations', () => ({ __esModule: true, default: {} }));

jest.mock('../sample-data', () => ({
  seedSampleMonth: jest.fn(() => {
    mockCalls.push('seed');
    if (mockFlow.failSeed) {
      throw new Error('seed failed');
    }
  }),
}));

beforeEach(() => {
  mockCalls.length = 0;
  mockStore.clear();
  mockFlow.failSeed = false;
  mockFlow.deleteErrors = [];
});

describe('getDemoFlagAsync', () => {
  it('reads the same flag as the sync read, without blocking', async () => {
    await expect(getDemoFlagAsync()).resolves.toBe(false);
    setDemoFlag(true);
    await expect(getDemoFlagAsync()).resolves.toBe(true);
    setDemoFlag(false);
    await expect(getDemoFlagAsync()).resolves.toBe(false);
  });
});

describe('enterDemoMode', () => {
  it('closes the real database, replaces the demo file, seeds, and sets the flag last', async () => {
    await enterDemoMode();

    expect(mockCalls).toEqual(['close', 'delete', 'open:demo', 'migrate', 'seed', 'flag:on']);
    expect(getDemoFlag()).toBe(true);
  });

  it('succeeds when the demo file does not exist yet ("not found" on first delete)', async () => {
    mockFlow.deleteErrors = [new Error("Database 'pitaka-demo.db' not found")];

    await enterDemoMode();

    expect(mockCalls).toEqual(['close', 'delete', 'open:demo', 'migrate', 'seed', 'flag:on']);
    expect(getDemoFlag()).toBe(true);
  });

  it('fails on any other delete error, leaving the flag off and reopening the real database', async () => {
    mockFlow.deleteErrors = [new Error('database is locked')];

    await expect(enterDemoMode()).rejects.toThrow('database is locked');

    expect(mockCalls).toEqual(['close', 'delete', 'flag:off', 'close', 'delete', 'open:real']);
    expect(getDemoFlag()).toBe(false);
  });

  it('rolls back to the real database when seeding fails, with the flag left off', async () => {
    mockFlow.failSeed = true;

    await expect(enterDemoMode()).rejects.toThrow('seed failed');

    expect(mockCalls).toEqual([
      'close',
      'delete',
      'open:demo',
      'migrate',
      'seed',
      'flag:off',
      'close',
      'delete',
      'open:real',
    ]);
    expect(getDemoFlag()).toBe(false);
  });
});

describe('exitDemoMode', () => {
  it('clears the flag, then closes and deletes the demo file and reopens the real one', async () => {
    setDemoFlag(true);
    mockCalls.length = 0;

    await exitDemoMode();

    expect(mockCalls).toEqual(['flag:off', 'close', 'delete', 'open:real']);
    expect(getDemoFlag()).toBe(false);
  });

  it('tolerates a missing demo file', async () => {
    mockFlow.deleteErrors = [new Error("Database 'pitaka-demo.db' not found")];

    await exitDemoMode();

    expect(mockCalls).toEqual(['flag:off', 'close', 'delete', 'open:real']);
  });
});

describe('demo flag', () => {
  it('is off by default and lives in the key-value store, not a database', () => {
    expect(getDemoFlag()).toBe(false);
    setDemoFlag(true);
    expect(getDemoFlag()).toBe(true);
    expect([...mockStore.keys()]).toEqual(['demo_mode']);
  });
});
