/**
 * @jest-environment node
 */
import type { SupabaseClient } from '@supabase/supabase-js';
import { USERS, adminClient, anonymousClient, removeRows, signedInClient } from './fixtures';

const alice = USERS.alice.id;
const bob = USERS.bob.id;

const OWNED_TABLES = ['food_entries', 'water_entries', 'bowel_entries'] as const;
const BOB_ROW = {
  food_entries: 'f-bob-1',
  water_entries: 'w-bob-1',
  bowel_entries: 'b-bob-1',
} as const;
const BOB_INGREDIENT = { food_ingredients: 'i-bob-1-a', water_ingredients: 'wi-bob-1-a' } as const;
const INGREDIENT_TABLES = ['food_ingredients', 'water_ingredients'] as const;

const newRow = (table: (typeof OWNED_TABLES)[number], id: string, userId: string) => {
  const base = { id, user_id: userId, timestamp: '2025-06-01T12:00:00Z' };
  switch (table) {
    case 'food_entries':
      return { ...base, meal_name: 'x', category: 'Lunch' };
    case 'water_entries':
      return { ...base, entry_name: 'x', volume_preset_id: 'glass', volume_ml: 250 };
    case 'bowel_entries':
      return { ...base, urgency: 'none' };
  }
};

const updatePatch = {
  food_entries: { meal_name: 'hijacked' },
  water_entries: { entry_name: 'hijacked' },
  bowel_entries: { notes: 'hijacked' },
} as const;

let aliceClient: SupabaseClient;

beforeAll(async () => {
  aliceClient = await signedInClient(USERS.alice);
});

const stillExists = async (table: string, id: string) => {
  const { data } = await adminClient().from(table).select('id').eq('id', id);
  return data!.length === 1;
};

describe.each(OWNED_TABLES)('%s isolation', (table) => {
  const bobRowId = BOB_ROW[table];

  it("hides another user's rows from reads", async () => {
    const { data, error } = await aliceClient.from(table).select('id').eq('id', bobRowId);

    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("only ever lists the signed-in user's own rows", async () => {
    const { data } = await aliceClient.from(table).select('user_id');

    expect(data!.length).toBeGreaterThan(0);
    expect(new Set(data!.map((r) => r.user_id))).toEqual(new Set([alice]));
  });

  it("cannot update another user's row", async () => {
    const { data, error } = await aliceClient
      .from(table)
      .update(updatePatch[table])
      .eq('id', bobRowId)
      .select('id');

    expect(error).toBeNull();
    expect(data).toEqual([]);
    const { data: row } = await adminClient().from(table).select('*').eq('id', bobRowId).single();
    expect(JSON.stringify(row)).not.toContain('hijacked');
  });

  it("cannot delete another user's row", async () => {
    await aliceClient.from(table).delete().eq('id', bobRowId);

    expect(await stillExists(table, bobRowId)).toBe(true);
  });

  it('cannot insert a row owned by someone else', async () => {
    const id = `it-rls-${table}-forged`;
    const { error } = await aliceClient.from(table).insert(newRow(table, id, bob));

    expect(error?.code).toBe('42501');
    expect(await stillExists(table, id)).toBe(false);
  });

  it('cannot hand one of its own rows to another user', async () => {
    const id = `it-rls-${table}-handover`;
    const { error: insertError } = await aliceClient.from(table).insert(newRow(table, id, alice));
    expect(insertError).toBeNull();
    try {
      const { error } = await aliceClient.from(table).update({ user_id: bob }).eq('id', id);

      expect(error?.code).toBe('42501');
      const { data } = await adminClient().from(table).select('user_id').eq('id', id).single();
      expect(data?.user_id).toBe(alice);
    } finally {
      await removeRows(table, [id]);
    }
  });

  it('exposes nothing to an anonymous client', async () => {
    const { data } = await anonymousClient().from(table).select('id');

    expect(data ?? []).toEqual([]);
  });
});

describe.each(INGREDIENT_TABLES)('%s isolation', (table) => {
  it("hides another user's ingredients", async () => {
    const { data } = await aliceClient.from(table).select('user_id');

    expect(data!.length).toBeGreaterThan(0);
    expect(new Set(data!.map((r) => r.user_id))).toEqual(new Set([alice]));
  });

  it("cannot update another user's ingredient", async () => {
    const { data } = await aliceClient
      .from(table)
      .update({ name: 'hijacked' })
      .eq('id', BOB_INGREDIENT[table])
      .select('id');

    expect(data).toEqual([]);
    const { data: row } = await adminClient()
      .from(table)
      .select('name')
      .eq('id', BOB_INGREDIENT[table])
      .single();
    expect(row?.name).not.toBe('hijacked');
  });
});

describe('user_profiles isolation', () => {
  it("cannot read or edit another user's profile", async () => {
    const { data: read } = await aliceClient.from('user_profiles').select('id').eq('id', bob);
    const { data: edited } = await aliceClient
      .from('user_profiles')
      .update({ display_name: 'hijacked' })
      .eq('id', bob)
      .select('id');

    expect(read).toEqual([]);
    expect(edited).toEqual([]);
    const { data: row } = await adminClient()
      .from('user_profiles')
      .select('display_name')
      .eq('id', bob)
      .single();
    expect(row?.display_name).toBe('Bob');
  });

  it("cannot create a profile row for another user's id", async () => {
    const { error } = await aliceClient
      .from('user_profiles')
      .upsert({ id: bob, display_name: 'hijacked' });

    expect(error).not.toBeNull();
  });
});

describe('health_reports', () => {
  it("hides another user's reports", async () => {
    const { data } = await aliceClient.from('health_reports').select('user_id');

    expect(new Set(data!.map((r) => r.user_id))).toEqual(new Set([alice]));
  });

  it('is immutable once generated: owners cannot edit their own report', async () => {
    const { data } = await aliceClient
      .from('health_reports')
      .update({ ai_report_text: 'tampered' })
      .eq('user_id', alice)
      .select('id');

    expect(data).toEqual([]);
    const { data: row } = await adminClient()
      .from('health_reports')
      .select('ai_report_text')
      .eq('user_id', alice)
      .single();
    expect(row?.ai_report_text).toBe('Alice report');
  });

  it("cannot delete another user's report", async () => {
    await aliceClient.from('health_reports').delete().eq('user_id', bob);

    const { data } = await adminClient().from('health_reports').select('id').eq('user_id', bob);
    expect(data).toHaveLength(1);
  });
});

describe('user-photos bucket', () => {
  const bobPath = `${bob}/it-rls-photo.enc`;
  const body = new Blob(['ciphertext']);

  beforeAll(async () => {
    const { error } = await adminClient()
      .storage.from('user-photos')
      .upload(bobPath, body, { upsert: true });
    if (error) throw error;
  });

  afterAll(async () => {
    await adminClient().storage.from('user-photos').remove([bobPath]);
  });

  it("cannot download another user's photo", async () => {
    const { data, error } = await aliceClient.storage.from('user-photos').download(bobPath);

    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it("cannot sign a URL for another user's photo", async () => {
    const { data, error } = await aliceClient.storage
      .from('user-photos')
      .createSignedUrl(bobPath, 60);

    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it("cannot overwrite or delete another user's photo", async () => {
    const overwrite = await aliceClient.storage
      .from('user-photos')
      .upload(bobPath, new Blob(['evil']), { upsert: true });
    await aliceClient.storage.from('user-photos').remove([bobPath]);

    expect(overwrite.error).not.toBeNull();
    const { data } = await adminClient().storage.from('user-photos').download(bobPath);
    expect(await data!.text()).toBe('ciphertext');
  });

  it('cannot list another user folder', async () => {
    const { data } = await aliceClient.storage.from('user-photos').list(bob);

    expect(data ?? []).toEqual([]);
  });
});
