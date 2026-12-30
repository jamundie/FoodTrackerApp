import { exec, execCount, execMaybe, ServiceError } from '@/lib/exec';

const resolved = (result: object) => Promise.resolve(result as never);

describe('exec', () => {
  it('returns the data on success', async () => {
    await expect(exec('op', resolved({ data: [{ id: 1 }], error: null }))).resolves.toEqual([
      { id: 1 },
    ]);
  });

  it('throws a ServiceError carrying the operation and code', async () => {
    const failure = exec(
      'fetchThing',
      resolved({ data: null, error: { message: 'denied', code: '42501' } }),
    );
    await expect(failure).rejects.toBeInstanceOf(ServiceError);
    await expect(failure).rejects.toMatchObject({
      message: 'fetchThing failed: denied',
      operation: 'fetchThing',
      code: '42501',
    });
  });

  it('accepts empty results by default', async () => {
    await expect(exec('op', resolved({ data: [], error: null }))).resolves.toEqual([]);
  });

  it.each([[[]], [null]])('rejects %p when rows are expected', async (data) => {
    await expect(
      exec('updateThing', resolved({ data, error: null }), { expectRows: true }),
    ).rejects.toThrow('updateThing failed: no rows matched');
  });

  it('passes when rows are expected and present', async () => {
    await expect(
      exec('op', resolved({ data: [{ id: 1 }], error: null }), { expectRows: true }),
    ).resolves.toHaveLength(1);
  });

  it('prefers the error body from a failed edge function call', async () => {
    const context = { status: 400, json: async () => ({ error: 'Image too large' }) };
    await expect(
      exec('analyse', resolved({ data: null, error: { message: 'non-2xx', context } })),
    ).rejects.toThrow('analyse failed: Image too large');
  });

  it('reads the message field of auth failures from an edge function', async () => {
    const context = { status: 401, json: async () => ({ message: 'Invalid JWT' }) };
    await expect(
      exec('analyse', resolved({ data: null, error: { message: 'non-2xx', context } })),
    ).rejects.toThrow('analyse failed: Invalid JWT');
  });

  it('falls back to the status when the error body is not JSON', async () => {
    const context = {
      status: 502,
      json: async () => {
        throw new SyntaxError('bad json');
      },
    };
    await expect(
      exec('analyse', resolved({ data: null, error: { message: 'non-2xx', context } })),
    ).rejects.toThrow('analyse failed: non-2xx (HTTP 502)');
  });
});

describe('execMaybe', () => {
  it('resolves to null when no row matched', async () => {
    await expect(execMaybe('op', resolved({ data: null, error: null }))).resolves.toBeNull();
  });

  it('still throws on error', async () => {
    await expect(
      execMaybe('op', resolved({ data: null, error: { message: 'boom' } })),
    ).rejects.toThrow('op failed: boom');
  });
});

describe('execCount', () => {
  it('returns the count', async () => {
    await expect(execCount('op', resolved({ data: null, count: 7, error: null }))).resolves.toBe(7);
  });

  it('throws instead of reporting 0 when the count query fails', async () => {
    await expect(
      execCount('op', resolved({ data: null, count: null, error: { message: 'boom' } })),
    ).rejects.toThrow('op failed: boom');
  });
});
