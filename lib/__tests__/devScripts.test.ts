/**
 * @jest-environment node
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

const { readDevUser } = require('../../scripts/lib/localEnv') as {
  readDevUser: (dir: string, env: Record<string, string>) => { email: string; password: string };
};
const { loadFixture } = require('../../scripts/lib/fixture') as {
  loadFixture: (file: string, now?: Date) => Record<string, string>;
};

const fixtures = path.resolve(__dirname, '../../scripts/fixtures');

describe('readDevUser', () => {
  let dir: string;
  const write = (file: string, email: string) =>
    fs.writeFileSync(
      path.join(dir, file),
      `EXPO_PUBLIC_DEV_EMAIL=${email}\nEXPO_PUBLIC_DEV_PASSWORD=pw\n`,
    );

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dev-env-'));
  });

  afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('prefers .env.development.local over .env.local, as Expo does', () => {
    write('.env.local', 'hosted@example.test');
    write('.env.development.local', 'local@example.test');

    expect(readDevUser(dir, {}).email).toBe('local@example.test');
  });

  it('lets the process environment override the files', () => {
    write('.env.local', 'file@example.test');

    expect(readDevUser(dir, { EXPO_PUBLIC_DEV_EMAIL: 'shell@example.test' }).email).toBe(
      'shell@example.test',
    );
  });

  it('says what to set when there are no credentials', () => {
    expect(() => readDevUser(dir, {})).toThrow(/EXPO_PUBLIC_DEV_EMAIL/);
  });
});

describe('edge function fixtures', () => {
  const now = new Date('2026-03-01T12:00:00Z');

  it('dates the report fixture relative to today', () => {
    expect(loadFixture(path.join(fixtures, 'generate-health-report.json'), now)).toEqual({
      periodStart: '2026-01-31',
      periodEnd: '2026-03-01',
    });
  });

  it('inlines the meal photo as base64', () => {
    const body = loadFixture(path.join(fixtures, 'analyse-meal-photo.json'), now);
    const photo = fs.readFileSync(path.resolve(__dirname, '../../e2e/fixtures/meal.jpg'));

    expect(Buffer.from(body.imageBase64, 'base64').equals(photo)).toBe(true);
  });

  it('rejects a day count that is not a whole number', () => {
    const file = path.join(os.tmpdir(), `bad-fixture-${process.pid}.json`);
    fs.writeFileSync(file, '{ "periodStart": "{{daysAgo:soon}}" }');

    expect(() => loadFixture(file, now)).toThrow(/whole number/);
    fs.rmSync(file);
  });
});
