import { supabase } from '@/lib/supabase';

// Only native modules are replaced; the Supabase client and trackingService under test are real.
jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

jest.mock('expo-file-system', () => ({
  EncodingType: { Base64: 'base64' },
  cacheDirectory: 'file:///cache/',
  readAsStringAsync: jest.fn(),
  writeAsStringAsync: jest.fn().mockResolvedValue(undefined),
}));

// Identity "encryption": storage round-trips are asserted byte for byte.
jest.mock('@/utils/photoEncryption', () => ({
  encryptPhoto: async (buffer: ArrayBuffer) => Buffer.from(buffer),
  decryptPhoto: async (buffer: ArrayBuffer) => Buffer.from(buffer),
}));

afterAll(async () => {
  await supabase.auth.stopAutoRefresh();
});
