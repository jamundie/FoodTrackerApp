// Test doubles for the edge function tests. Nothing here is imported by a deployed function.
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/server/peer/supabase-js";

const GEMINI_HOST = "generativelanguage.googleapis.com";

export type GeminiStub = {
  /** Parsed JSON bodies of every request made to Gemini. */
  requests: Array<{ contents: Array<{ parts: Array<Record<string, unknown>> }> }>;
  restore: () => void;
};

type GeminiReply = { text: string } | { status: number; body: unknown } | { throws: Error };

/** Replaces global fetch so any call to Gemini returns the given reply, and any other call fails the test. */
export function stubGemini(reply: GeminiReply): GeminiStub {
  const realFetch = globalThis.fetch;
  const realKey = Deno.env.get("GEMINI_API_KEY");
  Deno.env.set("GEMINI_API_KEY", "test-key");
  const stub: GeminiStub = {
    requests: [],
    restore: () => {
      globalThis.fetch = realFetch;
      if (realKey === undefined) Deno.env.delete("GEMINI_API_KEY");
      else Deno.env.set("GEMINI_API_KEY", realKey);
    },
  };

  globalThis.fetch = (input, init) => {
    const url = input instanceof Request ? input.url : String(input);
    if (!url.includes(GEMINI_HOST)) throw new Error(`Unexpected network call to ${url}`);
    stub.requests.push(JSON.parse(String(init?.body)));
    if ("throws" in reply) return Promise.reject(reply.throws);
    if ("status" in reply) return Promise.resolve(Response.json(reply.body, { status: reply.status }));
    return Promise.resolve(Response.json({ candidates: [{ content: { parts: [{ text: reply.text }] } }] }));
  };
  return stub;
}

export type RecordedRequest = { method: string; table: string; params: URLSearchParams; body: unknown };

export type FakeTables = {
  /** Rows returned by a read of each table. */
  rows?: Record<string, unknown[]>;
  /** Number returned for a head count of each table. */
  counts?: Record<string, number>;
  /** Table name to PostgREST error message, returned for any request to that table. */
  errors?: Record<string, string>;
};

/** A real supabase-js client whose HTTP layer is replaced by an in-memory PostgREST. */
export function fakeSupabase(tables: FakeTables = {}): { client: SupabaseClient; requests: RecordedRequest[] } {
  const requests: RecordedRequest[] = [];

  const respond = (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const table = url.pathname.split("/").pop()!;
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    requests.push({ method, table, params: url.searchParams, body });

    const error = tables.errors?.[table];
    if (error) return Promise.resolve(Response.json({ message: error, code: "XX000" }, { status: 500 }));

    if (method === "HEAD") {
      const count = tables.counts?.[table] ?? 0;
      return Promise.resolve(new Response(null, { status: 200, headers: { "content-range": `*/${count}` } }));
    }
    if (method === "POST") {
      return Promise.resolve(Response.json({ id: "report-1", ...body }, { status: 201 }));
    }
    return Promise.resolve(Response.json(tables.rows?.[table] ?? []));
  };

  const client = createClient("http://fake.test", "anon-key", {
    global: { fetch: respond },
    auth: { persistSession: false, autoRefreshToken: false },
  }) as unknown as SupabaseClient;
  return { client, requests };
}
