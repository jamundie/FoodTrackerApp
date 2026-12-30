/**
 * @jest-environment node
 */
import fs from 'fs';
import path from 'path';
import type { Server } from 'http';

const { assertLocalBundle, assertLocalSupabase } = require('../../e2e/guard') as {
  assertLocalBundle: (bundle: string) => void;
  assertLocalSupabase: (url: string) => void;
};
const { createServer, KNOWN_BARCODE } = require('../../e2e/stub-server') as {
  createServer: () => Server;
  KNOWN_BARCODE: string;
};

const root = path.resolve(__dirname, '../..');

const bundleWith = (url: string) =>
  `/* HMR env vars from Expo CLI (dev-only) */ process.env=Object.defineProperties(process.env, {"EXPO_PUBLIC_SUPABASE_ANON_KEY": { enumerable: true, value: "k" }, "EXPO_PUBLIC_SUPABASE_URL": { enumerable: true, value: "${url}" }});`;

describe('e2e local-only guard', () => {
  it('accepts a bundle that targets local Supabase', () => {
    expect(() => assertLocalBundle(bundleWith('http://127.0.0.1:54321'))).not.toThrow();
  });

  it('accepts localhost', () => {
    expect(() => assertLocalSupabase('http://localhost:54321')).not.toThrow();
  });

  it('refuses a bundle that targets a hosted Supabase project', () => {
    expect(() => assertLocalBundle(bundleWith('https://abcdefgh.supabase.co'))).toThrow(
      /abcdefgh\.supabase\.co/,
    );
  });

  it('refuses a host that only starts with a local name', () => {
    expect(() => assertLocalSupabase('https://127.0.0.1.evil.example')).toThrow(/refuses/);
  });

  it('refuses a bundle with no Supabase URL', () => {
    expect(() => assertLocalBundle('var x = 1;')).toThrow(/no EXPO_PUBLIC_SUPABASE_URL/);
  });

  it('refuses an unparseable URL', () => {
    expect(() => assertLocalSupabase('not a url')).toThrow(/not a valid/);
  });
});

describe('e2e stub server', () => {
  let server: Server;
  let base: string;

  beforeAll(async () => {
    server = createServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    base = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('answers an oat search with the product and any other search with nothing', async () => {
    const hit = await (await fetch(`${base}/cgi/search.pl?search_terms=Oat`)).json();
    const miss = await (await fetch(`${base}/cgi/search.pl?search_terms=toast`)).json();

    expect([
      hit.products.map((p: { product_name: string }) => p.product_name),
      miss.products,
    ]).toEqual([['E2E Oat Porridge'], []]);
  });

  it('answers the known barcode and reports any other as not found', async () => {
    const known = await (await fetch(`${base}/api/v2/product/${KNOWN_BARCODE}.json`)).json();
    const unknown = await (await fetch(`${base}/api/v2/product/1.json`)).json();

    expect([known.status, unknown.status]).toEqual([1, 0]);
  });

  it('returns detected ingredients to a vision request and prose to a text request', async () => {
    const post = (parts: unknown[]) =>
      fetch(`${base}/v1beta/models/gemini-2.5-flash:generateContent?key=k`, {
        method: 'POST',
        body: JSON.stringify({ contents: [{ parts }] }),
      }).then((r) => r.json());

    const vision = await post([
      { text: 'p' },
      { inline_data: { mime_type: 'image/jpeg', data: 'x' } },
    ]);
    const text = await post([{ text: 'p' }]);

    const visionText = vision.candidates[0].content.parts[0].text;
    const textText = text.candidates[0].content.parts[0].text;
    expect([JSON.parse(visionText)[0].name, textText.startsWith('E2E stub report')]).toEqual([
      'E2E Rice',
      true,
    ]);
  });

  it('fails loudly on a route it has no stub for', async () => {
    const res = await fetch(`${base}/unknown`);

    expect(res.status).toBe(404);
  });
});

describe('e2e flows', () => {
  const flowsDir = path.join(root, 'e2e/flows');
  const flows = fs.readdirSync(flowsDir).filter((f) => f.endsWith('.yaml'));
  const subflows = fs
    .readdirSync(path.join(root, 'e2e/subflows'))
    .filter((f) => f.endsWith('.yaml'))
    .map((f) => path.join('e2e/subflows', f));
  const files = [...flows.map((f) => path.join('e2e/flows', f)), ...subflows];

  const documentedIds = (() => {
    const text = fs.readFileSync(path.join(root, 'docs/FEATURES.md'), 'utf8');
    const ids = new Set<string>();
    for (const line of text.split('\n')) {
      if (!line.startsWith('|')) continue;
      const cell = line.split('|')[3] ?? '';
      for (const m of cell.matchAll(/`([^`]+)`/g)) ids.add(m[1]);
    }
    return [...ids];
  })();

  const toRegex = (doc: string) =>
    new RegExp(`^${doc.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{[^}]*\}/g, '.*')}$`);

  const idsUsedBy = (file: string) => {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    return [...text.matchAll(/^\s*(?:-\s+)?id:\s*"?([^"\n]+?)"?\s*$/gm)]
      .filter((m) => !/^\$\{[A-Z_]+\}$/.test(m[1]))
      .map((m) => m[1].replace(/^\$\{'([^']*)'\s*\+[^}]*\}$/, '$1{}'));
  };

  it('has the flows the ticket lists', () => {
    expect(flows.map((f) => f.replace(/\.yaml$/, ''))).toEqual([
      '01-sign-in',
      '02-meal-photo-crud',
      '03-ingredient-search-and-ai',
      '04-water-crud',
      '05-bowel-crud',
      '06-health-report',
      '07-export',
    ]);
  });

  it('only selects elements by a testID documented in docs/FEATURES.md', () => {
    const unknown = files.flatMap((file) =>
      idsUsedBy(file)
        .filter((id) => !documentedIds.some((doc) => toRegex(doc).test(id)))
        .map((id) => `${file}: ${id}`),
    );

    expect(unknown).toEqual([]);
  });

  it('passes a documented testID to the photo subflow', () => {
    const passed = files.flatMap((file) =>
      [...fs.readFileSync(path.join(root, file), 'utf8').matchAll(/PHOTO_BUTTON:\s*(\S+)/g)].map(
        (m) => m[1],
      ),
    );

    expect(passed.filter((id) => !documentedIds.some((doc) => toRegex(doc).test(id)))).toEqual([]);
    expect(passed.length).toBeGreaterThan(2);
  });

  it('actually selects elements by id', () => {
    const total = files.reduce((n, file) => n + idsUsedBy(file).length, 0);

    expect(total).toBeGreaterThan(60);
  });
});
