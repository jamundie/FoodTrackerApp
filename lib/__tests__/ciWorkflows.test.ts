/**
 * @jest-environment node
 */
import fs from 'fs';
import path from 'path';

const { summarise } = require('../../scripts/e2e-summary') as {
  summarise: (xml: string, artifactUrl?: string) => string;
};

const root = path.resolve(__dirname, '../..');
const read = (file: string) => fs.readFileSync(path.join(root, file), 'utf8');

/** Every file a function's entry point pulls in through relative imports. */
function importedBy(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const [, specifier] of read(file).matchAll(/(?:from|import)\s+['"](\.[^'"]+)['"]/g)) {
    importedBy(path.posix.join(path.posix.dirname(file), specifier), seen);
  }
  return seen;
}

describe('edge function deploy workflow', () => {
  const patterns = [
    ...read('.github/workflows/supabase-functions.yml').matchAll(/- '([^']+)'/g),
  ].map((m) => m[1]);
  const triggers = (file: string) =>
    patterns.some((p) => (p.endsWith('/**') ? file.startsWith(p.slice(0, -2)) : file === p));

  it('runs when any file a function imports changes', () => {
    const functions = fs
      .readdirSync(path.join(root, 'supabase/functions'))
      .filter((name) => !name.startsWith('_') && !name.startsWith('.'));
    const imported = functions.flatMap((name) => [
      ...importedBy(`supabase/functions/${name}/index.ts`),
    ]);

    expect(imported).toContain('lib/insightsEngine.ts');
    expect(imported.filter((file) => !triggers(file))).toEqual([]);
  });
});

describe('e2e summary', () => {
  const report = `<testsuites><testsuite tests="2">
    <testcase id="a" name="Sign in" time="41.4" status="SUCCESS"><properties/></testcase>
    <testcase id="b" name="Meals &amp; photos" time="12" status="ERROR">
      <failure>not visible</failure>
    </testcase>
  </testsuite></testsuites>`;

  it('counts failures and lists each flow', () => {
    const summary = summarise(report, 'https://example.test/artifact');

    expect(summary).toContain('### E2E: 1 of 2 flows failed');
    expect(summary).toContain('| Sign in | Passed | 41 |');
    expect(summary).toContain('| Meals & photos | **Failed** | 12 |');
    expect(summary).toContain('(https://example.test/artifact)');
  });

  it('says so when the run produced no report', () => {
    expect(summarise('')).toContain('no report');
  });
});
