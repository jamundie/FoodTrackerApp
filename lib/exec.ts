export class ServiceError extends Error {
  readonly operation: string;
  readonly code?: string;

  constructor(operation: string, detail: string, code?: string) {
    super(`${operation} failed: ${detail}`);
    this.name = 'ServiceError';
    this.operation = operation;
    this.code = code;
  }
}

type ErrorLike = { message: string; code?: string; context?: unknown };

type Result<T> = { data: T; error: ErrorLike | null; count?: number | null };

type ExecOptions = {
  /** Fail when the result is null or an empty array, e.g. an update that RLS silently matched to nothing. */
  expectRows?: boolean;
};

// FunctionsHttpError.message is always the generic "non-2xx" text; the real reason is in the response body (error.context).
async function describeError(error: ErrorLike): Promise<string> {
  const res = error.context as Response | undefined;
  if (!res || typeof res.status !== 'number' || typeof res.json !== 'function') {
    return error.message;
  }
  try {
    const body = await res.json();
    // Our handler returns { error }; @supabase/server auth failures return { message }
    if (typeof body?.error === 'string') return body.error;
    if (typeof body?.message === 'string') return body.message;
  } catch {
    // Body wasn't JSON (e.g. gateway 404/401 text), so fall back to the status
  }
  return `${error.message} (HTTP ${res.status})`;
}

async function settle<T>(operation: string, query: PromiseLike<Result<T>>) {
  const result = await query;
  if (result.error) {
    throw new ServiceError(operation, await describeError(result.error), result.error.code);
  }
  return result;
}

/**
 * Awaits a Supabase query, storage or function call and throws a `ServiceError` on failure.
 * Writes without `.select()` resolve to null data; callers of those ignore the return value.
 */
export async function exec<T>(
  operation: string,
  query: PromiseLike<Result<T>>,
  { expectRows = false }: ExecOptions = {},
): Promise<NonNullable<T>> {
  const { data } = await settle(operation, query);
  if (expectRows && (data == null || (Array.isArray(data) && data.length === 0))) {
    throw new ServiceError(operation, 'no rows matched');
  }
  return data as NonNullable<T>;
}

/** Like `exec` for `.maybeSingle()` reads where no matching row is a valid outcome. */
export async function execMaybe<T>(operation: string, query: PromiseLike<Result<T>>): Promise<T> {
  const { data } = await settle(operation, query);
  return data;
}

/** Like `exec` for `{ count: 'exact' }` queries; returns the count. */
export async function execCount(
  operation: string,
  query: PromiseLike<Result<unknown>>,
): Promise<number> {
  const { count } = await settle(operation, query);
  return count ?? 0;
}
