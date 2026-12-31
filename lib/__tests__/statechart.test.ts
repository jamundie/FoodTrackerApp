/**
 * @jest-environment node
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '../..');
const doc = fs.readFileSync(path.join(root, 'docs/diagrams/meal-logging.md'), 'utf8');

const transitionIds = [...doc.matchAll(/^\s+\S+ --> \S+: ([FAP]\d+) /gm)].map((m) => m[1]);
const rows = [...doc.matchAll(/^\| ([FAP]\d+) \| (.*) \|[^|]*\|$/gm)];

const citations = rows.flatMap(([, id, cell]) => {
  const file = /`([^`]+)`/.exec(cell)?.[1] ?? '';
  return [...cell.matchAll(/"([^"]+)"/g)].map((m) => ({ id, file, name: m[1] }));
});

describe('meal logging statechart', () => {
  it('gives every transition in the diagrams exactly one coverage row', () => {
    expect(rows.map((r) => r[1])).toEqual(transitionIds);
    expect(new Set(transitionIds).size).toBe(transitionIds.length);
    expect(transitionIds.length).toBeGreaterThan(30);
  });

  it('only cites tests that exist', () => {
    const missing = citations.filter(({ file, name }) => {
      const source = fs.readFileSync(path.join(root, file), 'utf8');
      return !source.includes(`it('${name}'`);
    });

    expect(missing).toEqual([]);
    expect(citations.length).toBeGreaterThan(30);
  });
});
