/**
 * @jest-environment node
 */
import { Client } from 'pg';
import * as service from '@/lib/trackingService';
import { supabase } from '@/lib/supabase';
import type { BowelEntry, FoodEntry, WaterEntry } from '@/types/tracking';
import { USERS, signInApp } from './fixtures';

type Op = 'select' | 'insert' | 'update' | 'delete';
const key = (table: string, op: Op) => `${table}:${op}`;

const used = new Set<string>();

function record(table: string, builder: Record<string, unknown>): void {
  for (const [method, ops] of [
    ['select', ['select']],
    ['insert', ['insert']],
    ['update', ['update', 'select']],
    ['delete', ['delete', 'select']],
    ['upsert', ['insert', 'update', 'select']],
  ] as const) {
    const original = builder[method] as (...args: unknown[]) => unknown;
    builder[method] = (...args: unknown[]) => {
      // A chained .select() on a write is the RETURNING clause, which also needs SELECT; a bare read is SELECT.
      for (const op of ops) used.add(key(table, op));
      return original.apply(builder, args);
    };
  }
}

const STORAGE_OPS: Record<string, Op[]> = {
  upload: ['insert'],
  download: ['select'],
  createSignedUrl: ['select'],
  remove: ['delete', 'select'],
  list: ['select'],
};

function instrument(): () => void {
  const realFrom = supabase.from.bind(supabase);
  const realStorageFrom = supabase.storage.from.bind(supabase.storage);

  (supabase as { from: unknown }).from = (table: string) => {
    const builder = realFrom(table) as unknown as Record<string, unknown>;
    record(table, builder);
    return builder;
  };

  (supabase.storage as { from: unknown }).from = (bucket: string) => {
    const bucketApi = realStorageFrom(bucket) as unknown as Record<string, unknown>;
    for (const [method, ops] of Object.entries(STORAGE_OPS)) {
      const original = bucketApi[method] as (...args: unknown[]) => unknown;
      bucketApi[method] = (...args: unknown[]) => {
        const options = args[2] as { upsert?: boolean } | undefined;
        for (const op of ops) used.add(key(`storage.objects(${bucket})`, op));
        // storage-js turns an upsert into INSERT ... ON CONFLICT DO UPDATE
        if (method === 'upload' && options?.upsert)
          used.add(key(`storage.objects(${bucket})`, 'update'));
        return original.apply(bucketApi, args);
      };
    }
    return bucketApi;
  };

  return () => {
    (supabase as { from: unknown }).from = realFrom;
    (supabase.storage as { from: unknown }).from = realStorageFrom;
  };
}

const alice = USERS.alice.id;
const food: FoodEntry = {
  id: 'it-cov-food',
  mealName: 'x',
  category: 'Lunch',
  timestamp: '2025-06-01T12:00:00.000Z',
  ingredients: [{ id: 'it-cov-food-i', name: 'x', amount: 1, unit: 'g' }],
};
const water: WaterEntry = {
  id: 'it-cov-water',
  entryName: 'x',
  timestamp: '2025-06-01T12:00:00.000Z',
  volumePresetId: 'glass',
  volumeMl: 250,
  ingredients: [{ id: 'it-cov-water-i', name: 'x', amount: 1, unit: 'ml' }],
};
const bowel: BowelEntry = {
  id: 'it-cov-bowel',
  timestamp: '2025-06-01T12:00:00.000Z',
  falseAlarm: false,
  bristolType: 4,
  urgency: 'none',
  hasBlood: false,
  painLevel: 0,
};

async function exerciseEveryServiceFunction(): Promise<void> {
  const FileSystem = jest.requireMock('expo-file-system');
  FileSystem.readAsStringAsync.mockResolvedValue(Buffer.from('x').toString('base64'));
  const photoPath = `${alice}/it-cov-photo.enc`;

  await service.fetchUserProfile(alice);
  await service.upsertUserProfile(alice, (await service.fetchUserProfile(alice))!);

  await service.insertFoodEntry(alice, food);
  await service.updateFoodEntry(alice, food);
  await service.fetchFoodEntries(alice);
  await service.deleteFoodEntry(alice, food.id);

  await service.insertWaterEntry(alice, water);
  await service.updateWaterEntry(alice, water);
  await service.fetchWaterEntries(alice);
  await service.deleteWaterEntry(alice, water.id);

  await service.insertBowelEntry(alice, bowel);
  await service.updateBowelEntry(alice, bowel);
  await service.fetchBowelEntries(alice);
  await service.deleteBowelEntry(alice, bowel.id);

  await service.fetchEntryCounts(alice);
  await service.fetchHealthReports(alice);

  await service.uploadPhoto(alice, 'it-cov-photo', 'file:///x.jpg');
  await service.uploadPhoto(alice, 'it-cov-photo', 'file:///x.jpg');
  await service.getDecryptedPhotoUri(photoPath);
  await service.deletePhoto(photoPath);
}

type Policy = { schemaname: string; tablename: string; cmd: string; roles: string[] };

let policyOps: Set<string>;
let tablesWithoutRls: string[];

beforeAll(async () => {
  const db = new Client({ connectionString: process.env.SUPABASE_TEST_DB_URL });
  await db.connect();
  try {
    const { rows } = await db.query<Policy>(
      `select schemaname, tablename, cmd, roles::text[] as roles from pg_policies
       where schemaname in ('public', 'storage') and tablename <> 'migrations'`,
    );
    policyOps = new Set();
    for (const p of rows) {
      if (!p.roles.some((r) => r === 'authenticated' || r === 'public')) continue;
      const ops: Op[] =
        p.cmd === 'ALL' ? ['select', 'insert', 'update', 'delete'] : [p.cmd.toLowerCase() as Op];
      const table = p.schemaname === 'storage' ? 'storage.objects' : p.tablename;
      for (const op of ops) policyOps.add(key(table, op));
    }
    const { rows: tables } = await db.query<{ relname: string }>(
      `select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity`,
    );
    tablesWithoutRls = tables.map((t) => t.relname);
  } finally {
    await db.end();
  }
});

describe('RLS policy coverage', () => {
  it('enables row level security on every public table', () => {
    expect(tablesWithoutRls).toEqual([]);
  });

  it('has a policy for every table operation trackingService performs', async () => {
    await signInApp(USERS.alice);
    const restore = instrument();
    try {
      await exerciseEveryServiceFunction();
    } finally {
      restore();
    }

    const hasPolicy = ([name, op]: [string, string]) =>
      policyOps.has(
        name.startsWith('storage.objects(') ? `storage.objects:${op}` : `${name}:${op}`,
      );
    const missing = [...used]
      .map((k) => k.split(':') as [string, string])
      .filter((pair) => !hasPolicy(pair))
      .map(([name, op]) => `${op} on ${name}`)
      .sort();

    expect(used.size).toBeGreaterThan(15);
    expect(missing).toEqual([]);
  });
});
