import * as fc from 'fast-check';
import { mergePage, nextPageLimit } from '@/utils/pagination';

type Entry = { id: string; timestamp: string };

const BASE = Date.UTC(2025, 0, 1);
// Few distinct timestamps, so ties (several entries sharing the cursor instant) are the norm.
const dataset = fc
  .array(fc.integer({ min: 0, max: 8 }), { minLength: 0, maxLength: 60 })
  .map((slots) =>
    slots
      .map((slot, i): Entry => ({
        id: `e${i}`,
        timestamp: new Date(BASE + slot * 3_600_000).toISOString(),
      }))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp) || a.id.localeCompare(b.id)),
  );

/** What lib/trackingService.ts does: newest first, ties by id, inclusive `until`, offset 0. */
const fetchPage = (all: Entry[], until: string, limit: number): Entry[] =>
  all.filter((e) => e.timestamp <= until).slice(0, limit);

/** What TrackingContext.loadMore does, repeated until nothing new arrives. */
function loadEverything(all: Entry[], initialCount: number, pageSize: number): Entry[] {
  let loaded = all.slice(0, initialCount);
  if (loaded.length === 0) return loaded;
  let cursor = loaded[loaded.length - 1].timestamp;
  for (let guard = 0; guard < all.length + 2; guard++) {
    const page = fetchPage(all, cursor, nextPageLimit(loaded, cursor, pageSize));
    if (page.length === 0) break;
    cursor = page[page.length - 1].timestamp;
    loaded = mergePage(loaded, page);
  }
  return loaded;
}

describe('mergePage', () => {
  // Ids are a primary key, so neither list can repeat one.
  const entries = fc.uniqueArray(fc.record({ id: fc.string({ maxLength: 3 }), n: fc.nat() }), {
    selector: (e) => e.id,
    maxLength: 15,
  });

  it('never introduces a duplicate id', () => {
    fc.assert(
      fc.property(entries, entries, (existing, page) => {
        const merged = mergePage(existing, page);

        expect(new Set(merged.map((e) => e.id)).size).toBe(merged.length);
      }),
    );
  });

  it('keeps existing entries first and unchanged, then the page entries that were not loaded', () => {
    fc.assert(
      fc.property(entries, entries, (existing, page) => {
        const merged = mergePage(existing, page);
        const loadedIds = new Set(existing.map((e) => e.id));

        expect(merged.slice(0, existing.length)).toEqual(existing);
        expect(merged.slice(existing.length)).toEqual(page.filter((e) => !loadedIds.has(e.id)));
      }),
    );
  });

  it('is idempotent: merging the same page twice equals merging it once', () => {
    fc.assert(
      fc.property(entries, entries, (existing, page) => {
        expect(mergePage(mergePage(existing, page), page)).toEqual(mergePage(existing, page));
      }),
    );
  });
});

describe('cursor pagination', () => {
  it('loads every entry exactly once and keeps newest-first order, however many share a timestamp', () => {
    fc.assert(
      fc.property(
        dataset,
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 6 }),
        (all, initialCount, pageSize) => {
          const loaded = loadEverything(all, initialCount, pageSize);

          expect(loaded.map((e) => e.id)).toEqual(all.map((e) => e.id));
        },
      ),
      { numRuns: 300 },
    );
  });

  it('asks for exactly the page size plus the entries already loaded at the cursor instant', () => {
    fc.assert(
      fc.property(dataset, fc.integer({ min: 1, max: 20 }), (loaded, pageSize) => {
        fc.pre(loaded.length > 0);
        const cursor = loaded[loaded.length - 1].timestamp;
        const atCursor = loaded.filter((e) => e.timestamp === cursor).length;

        expect(nextPageLimit(loaded, cursor, pageSize)).toBe(pageSize + atCursor);
      }),
    );
  });

  it('would stall without the tie allowance: a page of only already-loaded rows adds nothing', () => {
    const tied: Entry[] = ['a', 'b', 'c', 'd'].map((id) => ({
      id,
      timestamp: '2025-01-01T12:00:00.000Z',
    }));
    const extra: Entry = { id: 'e', timestamp: '2025-01-01T11:00:00.000Z' };
    const all = [...tied, extra];
    const cursor = tied[0].timestamp;

    const naive = mergePage(tied, fetchPage(all, cursor, 2));
    const withAllowance = mergePage(tied, fetchPage(all, cursor, nextPageLimit(tied, cursor, 2)));

    expect(naive.map((e) => e.id)).toEqual(['a', 'b', 'c', 'd']);
    expect(withAllowance.map((e) => e.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
  });
});
