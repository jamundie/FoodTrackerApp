/**
 * @jest-environment node
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const SOURCE_DIRS = ['app', 'components'];

function sourceFiles(dir: string): string[] {
  return fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap((entry) => {
    const rel = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === '__tests__' ? [] : sourceFiles(rel);
    return entry.name.endsWith('.tsx') ? [rel] : [];
  });
}

const normalise = (id: string) => id.replace(/\$\{[^}]*\}|\{[^}]*\}/g, '{}');

function sourceTestIds(): Map<string, Set<string>> {
  const ids = new Map<string, Set<string>>();
  const patterns = [
    /testID="([^"]+)"/g,
    /testID=\{`([^`]+)`\}/g,
    /tabBarButtonTestID:\s*'([^']+)'/g,
  ];
  for (const file of SOURCE_DIRS.flatMap(sourceFiles)) {
    const text = fs.readFileSync(path.join(root, file), 'utf8');
    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern)) {
        const id = normalise(match[1]);
        ids.set(id, (ids.get(id) ?? new Set()).add(file));
      }
    }
  }
  return ids;
}

type FeatureRow = { feature: string; files: string[]; ids: string[] };

function documentedRows(): FeatureRow[] {
  const lines = fs.readFileSync(path.join(root, 'docs/FEATURES.md'), 'utf8').split('\n');
  const rows: FeatureRow[] = [];
  let inTable = false;
  for (const line of lines) {
    if (!line.startsWith('|')) {
      inTable = false;
      continue;
    }
    const cells = line
      .split(/\|/)
      .slice(1, -1)
      .map((c) => c.trim());
    if (cells[2] === 'testIDs') {
      inTable = true;
      continue;
    }
    if (!inTable || /^-+$/.test(cells[0])) continue;
    const ticks = (cell: string) => [...cell.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    rows.push({ feature: cells[0], files: ticks(cells[1]), ids: ticks(cells[2]) });
  }
  return rows;
}

describe('docs/FEATURES.md', () => {
  const rows = documentedRows();
  const documented = new Set(rows.flatMap((r) => r.ids.map(normalise)));
  const inSource = sourceTestIds();

  it('parses a non-trivial number of feature rows', () => {
    expect(rows.length).toBeGreaterThan(30);
  });

  it('lists every testID used in app/ and components/', () => {
    const missing = [...inSource.keys()].filter((id) => !documented.has(id));
    expect(missing).toEqual([]);
  });

  it('lists no testID that the source does not define', () => {
    const stale = [...documented].filter((id) => !inSource.has(id));
    expect(stale).toEqual([]);
  });

  it('points at files that exist', () => {
    const missing = rows
      .flatMap((r) => r.files)
      .filter((file) => !fs.existsSync(path.join(root, file)));
    expect(missing).toEqual([]);
  });

  it('only lists a testID against a file that defines it', () => {
    const wrong = rows.flatMap((row) =>
      row.ids
        .map(normalise)
        .filter((id) => {
          const definedIn = inSource.get(id);
          return definedIn !== undefined && !row.files.some((file) => definedIn.has(file));
        })
        .map((id) => `${row.feature}: ${id}`),
    );
    expect(wrong).toEqual([]);
  });
});
