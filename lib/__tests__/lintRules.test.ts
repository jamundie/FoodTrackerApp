/**
 * @jest-environment node
 */
import { ESLint } from 'eslint';

// Jest's VM sandbox rejects ESLint's dynamic import of the config file, so hand it the config.
const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: require('../../eslint.config.js'),
});

async function messagesFor(filePath: string, code: string): Promise<string[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result.messages.map((m) => `${m.ruleId}: ${m.message}`);
}

const hasRule = (messages: string[], rule: string, fragment?: string) =>
  messages.some((m) => m.startsWith(`${rule}:`) && (!fragment || m.includes(fragment)));

jest.setTimeout(60_000);

describe('architecture lint rules', () => {
  describe('Supabase client boundary', () => {
    const code = "import { supabase } from '@/lib/supabase';\nexport const x = supabase;\n";

    it('rejects the Supabase client in a hook', async () => {
      expect(
        hasRule(await messagesFor('hooks/useThing.ts', code), 'no-restricted-imports', 'Supabase'),
      ).toBe(true);
    });

    it('rejects the Supabase client in a component', async () => {
      expect(
        hasRule(
          await messagesFor('components/Thing.tsx', code),
          'no-restricted-imports',
          'Supabase',
        ),
      ).toBe(true);
    });

    it.each([
      'lib/trackingService.ts',
      'hooks/AuthContext.tsx',
      'lib/__tests__/integration/fixtures.ts',
    ])('allows it in %s', async (file) => {
      expect(hasRule(await messagesFor(file, code), 'no-restricted-imports')).toBe(false);
    });
  });

  describe('UI service boundary', () => {
    it.each(['@/lib/trackingService', '@/lib/openFoodFactsService', '@/lib/geminiService'])(
      'rejects %s in a component',
      async (specifier) => {
        const messages = await messagesFor(
          'components/Thing.tsx',
          `import * as svc from '${specifier}';\nexport const x = svc;\n`,
        );
        expect(hasRule(messages, 'no-restricted-imports', 'Use a hook')).toBe(true);
      },
    );

    it('allows a hook to import the service', async () => {
      const messages = await messagesFor(
        'hooks/useThing.ts',
        "import * as svc from '@/lib/openFoodFactsService';\nexport const x = svc;\n",
      );
      expect(hasRule(messages, 'no-restricted-imports')).toBe(false);
    });
  });

  describe('imports', () => {
    it('rejects parent-relative imports', async () => {
      const messages = await messagesFor(
        'hooks/useThing.ts',
        "import x from '../utils/a';\nexport { x };\n",
      );
      expect(hasRule(messages, 'no-restricted-imports', "'@/' alias")).toBe(true);
    });

    it('rejects other chart libraries', async () => {
      const messages = await messagesFor(
        'components/Chart.tsx',
        "import { VictoryBar } from 'victory-native';\nexport const x = VictoryBar;\n",
      );
      expect(hasRule(messages, 'no-restricted-imports', 'Skia is the only chart library')).toBe(
        true,
      );
    });

    it('allows Skia', async () => {
      const messages = await messagesFor(
        'components/Chart.tsx',
        "import { Canvas } from '@shopify/react-native-skia';\nexport const x = Canvas;\n",
      );
      expect(hasRule(messages, 'no-restricted-imports')).toBe(false);
    });
  });

  describe('inline styles', () => {
    it('rejects a literal style object', async () => {
      const messages = await messagesFor(
        'components/Thing.tsx',
        "import { View } from 'react-native';\nexport const T = () => <View style={{ flex: 1 }} />;\n",
      );
      expect(hasRule(messages, 'react-native/no-inline-styles')).toBe(true);
    });
  });

  describe('Date.now', () => {
    const code = 'export const now = Date.now();\n';

    it.each(['components/Thing.tsx', 'hooks/useThing.ts', 'lib/thing.ts'])(
      'is rejected in %s',
      async (file) => {
        expect(hasRule(await messagesFor(file, code), 'no-restricted-syntax', 'dateUtils')).toBe(
          true,
        );
      },
    );

    it('is allowed in utils/dateUtils.ts and in tests', async () => {
      expect(hasRule(await messagesFor('utils/dateUtils.ts', code), 'no-restricted-syntax')).toBe(
        false,
      );
      expect(
        hasRule(await messagesFor('hooks/__tests__/a.test.ts', code), 'no-restricted-syntax'),
      ).toBe(false);
    });
  });

  describe('useEffect', () => {
    const code =
      "import { useEffect } from 'react';\nexport function T() {\n  useEffect(() => {}, []);\n  return null;\n}\n";
    const namespaced =
      "import * as React from 'react';\nexport function T() {\n  React.useEffect(() => {}, []);\n  return null;\n}\n";

    it.each([
      ['components/Thing.tsx', code],
      ['app/(tabs)/thing.tsx', code],
      ['components/Thing.tsx', namespaced],
    ])('is rejected in %s', async (file, source) => {
      const messages = await messagesFor(file, source);
      expect(hasRule(messages, 'no-restricted-syntax', 'only allowed in hooks/')).toBe(true);
    });

    it('is allowed in hooks/', async () => {
      expect(hasRule(await messagesFor('hooks/useThing.ts', code), 'no-restricted-syntax')).toBe(
        false,
      );
    });
  });

  describe('raw timers', () => {
    it.each([
      ['setTimeout', 'setTimeout(() => {}, 10);'],
      ['setInterval', 'setInterval(() => {}, 10);'],
      ['global.setTimeout', 'global.setTimeout(() => {}, 10);'],
    ])('rejects %s in a component', async (_name, call) => {
      const messages = await messagesFor(
        'components/Thing.tsx',
        `export const run = () => { ${call} };\n`,
      );
      expect(hasRule(messages, 'no-restricted-syntax', 'No raw timers')).toBe(true);
    });

    it('allows timers in hooks/', async () => {
      const messages = await messagesFor(
        'hooks/useThing.ts',
        'export const run = () => { setTimeout(() => {}, 10); };\n',
      );
      expect(hasRule(messages, 'no-restricted-syntax')).toBe(false);
    });
  });

  describe('swallowed errors', () => {
    it.each([
      ['empty array fallback', 'p.catch(() => [])'],
      ['empty handler', 'p.catch(() => {})'],
      ['undefined fallback', 'p.catch(() => undefined)'],
      ['null fallback', 'p.catch(() => null)'],
    ])('rejects %s', async (_name, expr) => {
      const messages = await messagesFor(
        'lib/thing.ts',
        `declare const p: Promise<unknown[]>;\nexport const r = ${expr};\n`,
      );
      expect(hasRule(messages, 'no-restricted-syntax', 'Do not swallow errors')).toBe(true);
    });

    it('rejects an empty catch block', async () => {
      const messages = await messagesFor(
        'lib/thing.ts',
        'declare function g(): void;\nexport function f() {\n  try {\n    g();\n  } catch {}\n}\n',
      );
      expect(hasRule(messages, 'no-empty')).toBe(true);
    });

    it('allows a catch that handles the error', async () => {
      const messages = await messagesFor(
        'lib/thing.ts',
        'declare const p: Promise<unknown>;\nexport const r = p.catch((e) => console.warn(e));\n',
      );
      expect(hasRule(messages, 'no-restricted-syntax')).toBe(false);
    });
  });

  describe('explicit any', () => {
    it.each(['lib/thing.ts', 'components/Thing.tsx', 'components/__tests__/forms/a.test.tsx'])(
      'is rejected in %s',
      async (file) => {
        const messages = await messagesFor(file, 'export const f = (x: any) => x;\n');
        expect(hasRule(messages, '@typescript-eslint/no-explicit-any')).toBe(true);
      },
    );
  });

  describe('component test location', () => {
    const code = 'export {};\n';

    it('rejects a test in the root of components/__tests__', async () => {
      const messages = await messagesFor('components/__tests__/Thing.test.tsx', code);
      expect(hasRule(messages, 'no-restricted-syntax', 'subfolder of components/__tests__')).toBe(
        true,
      );
    });

    it('allows a test in a subfolder', async () => {
      const messages = await messagesFor('components/__tests__/forms/Thing.test.tsx', code);
      expect(hasRule(messages, 'no-restricted-syntax')).toBe(false);
    });
  });

  describe('tests that cannot fail', () => {
    const file = 'utils/__tests__/thing.test.ts';
    const wrap = (body: string) => `it('x', () => {\n${body}\n});\n`;

    it('rejects expect() on a literal', async () => {
      const messages = await messagesFor(file, wrap('expect(true).toBe(true);'));
      expect(hasRule(messages, 'no-restricted-syntax', 'can never fail')).toBe(true);
    });

    it('rejects a test with no assertion', async () => {
      const messages = await messagesFor(file, wrap('const a = 1 + 1;'));
      expect(hasRule(messages, 'jest/expect-expect')).toBe(true);
    });

    it('rejects an assertion inside a conditional', async () => {
      const messages = await messagesFor(file, wrap('const a = 1;\nif (a) expect(a).toBe(1);'));
      expect(hasRule(messages, 'jest/no-conditional-expect')).toBe(true);
    });

    it('rejects skipped and focused tests', async () => {
      const skipped = await messagesFor(file, "it.skip('x', () => { expect(1 + 1).toBe(2); });\n");
      const focused = await messagesFor(file, "it.only('x', () => { expect(1 + 1).toBe(2); });\n");
      expect(hasRule(skipped, 'jest/no-disabled-tests')).toBe(true);
      expect(hasRule(focused, 'jest/no-focused-tests')).toBe(true);
    });

    it('rejects an expect without a matcher', async () => {
      const messages = await messagesFor(file, wrap('expect(1 + 1);'));
      expect(hasRule(messages, 'jest/valid-expect')).toBe(true);
    });

    it('allows a real assertion', async () => {
      const messages = await messagesFor(file, wrap('expect(1 + 1).toBe(2);'));
      expect(messages).toEqual([]);
    });
  });
});
