import { assert, assertEquals, assertStringIncludes } from "@std/assert";
import { FakeTime } from "@std/testing/time";
import { fakeSupabase, type FakeTables, stubGemini } from "../_shared/testing.ts";
import { handleRequest, RATE_LIMIT_MAX_REPORTS, RATE_LIMIT_WINDOW_HOURS } from "./index.ts";
import { countRecentReports } from "./db.ts";
import { BLOOD_SAFETY_BLOCK } from "./safety.ts";

const USER = { id: "user-1" };

const post = (body: unknown) =>
  new Request("http://localhost/generate-health-report", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const bowelRow = (overrides: Record<string, unknown> = {}) => ({
  id: "b1",
  timestamp: "2025-03-03T08:00:00Z",
  false_alarm: false,
  bristol_type: 4,
  volume: null,
  urgency: "none",
  has_blood: false,
  pain_level: 0,
  notes: null,
  photo_storage_path: null,
  ...overrides,
});

const PERIOD = { periodStart: "2025-03-01", periodEnd: "2025-03-07" };

async function run(body: unknown, tables: FakeTables = {}, gemini = { text: "A quiet week overall." }) {
  const db = fakeSupabase(tables);
  const stub = stubGemini(gemini);
  try {
    const res = await handleRequest(post(body), { supabase: db.client, userClaims: USER });
    return { res, json: await res.json(), db, stub };
  } finally {
    stub.restore();
  }
}

Deno.test("rejects anything but POST", async () => {
  const db = fakeSupabase();
  const res = await handleRequest(new Request("http://localhost/x", { method: "GET" }), {
    supabase: db.client,
    userClaims: USER,
  });

  assertEquals(res.status, 405);
  assertEquals(db.requests.length, 0);
});

Deno.test("rejects a body that is not JSON", async () => {
  const { res, db } = await run("{not json");

  assertEquals(res.status, 400);
  assertEquals(db.requests.length, 0);
});

for (
  const [name, body] of [
    ["missing periodStart", { periodEnd: "2025-03-07" }],
    ["missing periodEnd", { periodStart: "2025-03-01" }],
    ["wrong format", { periodStart: "01/03/2025", periodEnd: "2025-03-07" }],
    ["a timestamp instead of a date", { periodStart: "2025-03-01T00:00:00Z", periodEnd: "2025-03-07" }],
    ["month 13", { periodStart: "2025-13-01", periodEnd: "2025-03-07" }],
    ["a date that does not exist (31 Feb)", { periodStart: "2025-02-31", periodEnd: "2025-03-07" }],
    ["a date that does not exist (31 Apr)", { periodStart: "2025-03-01", periodEnd: "2025-04-31" }],
    ["start after end", { periodStart: "2025-03-08", periodEnd: "2025-03-07" }],
  ] as const
) {
  Deno.test(`rejects ${name} before touching the database or Gemini`, async () => {
    const { res, db, stub } = await run(body);

    assertEquals(res.status, 400);
    assertEquals(db.requests.length, 0);
    assertEquals(stub.requests.length, 0);
  });
}

Deno.test("accepts a leap day", async () => {
  const { res } = await run({ periodStart: "2024-02-29", periodEnd: "2024-02-29" });

  assertEquals(res.status, 200);
});

Deno.test("countRecentReports counts the caller's reports generated inside the window", async () => {
  using _time = new FakeTime(new Date("2025-03-10T12:00:00.000Z"));
  const db = fakeSupabase({ counts: { health_reports: 3 } });

  const count = await countRecentReports(db.client, "user-1", 24);

  assertEquals(count, 3);
  const [request] = db.requests;
  assertEquals(request.method, "HEAD");
  assertEquals(request.table, "health_reports");
  assertEquals(request.params.get("user_id"), "eq.user-1");
  assertEquals(request.params.get("generated_at"), "gte.2025-03-09T12:00:00.000Z");
});

Deno.test("countRecentReports throws on a database error instead of reporting zero", async () => {
  const db = fakeSupabase({ errors: { health_reports: "connection lost" } });

  let message = "";
  try {
    await countRecentReports(db.client, "user-1", 24);
  } catch (err) {
    message = (err as Error).message;
  }

  assertStringIncludes(message, "countRecentReports failed");
});

Deno.test("allows a report one below the rate limit", async () => {
  const { res, stub } = await run(PERIOD, { counts: { health_reports: RATE_LIMIT_MAX_REPORTS - 1 } });

  assertEquals(res.status, 200);
  assertEquals(stub.requests.length, 1);
});

for (const count of [RATE_LIMIT_MAX_REPORTS, RATE_LIMIT_MAX_REPORTS + 3]) {
  Deno.test(`returns 429 at ${count} recent reports, without calling Gemini or saving anything`, async () => {
    const { res, json, db, stub } = await run(PERIOD, { counts: { health_reports: count } });

    assertEquals(res.status, 429);
    assertStringIncludes(json.error, `max ${RATE_LIMIT_MAX_REPORTS} reports per ${RATE_LIMIT_WINDOW_HOURS}h`);
    assertEquals(stub.requests.length, 0);
    assertEquals(db.requests.filter((r) => r.method === "POST").length, 0);
  });
}

Deno.test("a database failure while checking the rate limit is a 500, not a free pass", async () => {
  const { res, json, stub } = await run(PERIOD, { errors: { health_reports: "connection lost" } });

  assertEquals(res.status, 500);
  assertStringIncludes(json.error, "connection lost");
  assertEquals(stub.requests.length, 0);
});

Deno.test("blood recorded and the model omits doctor advice: the fixed safety block is stored", async () => {
  const { res, json, db } = await run(
    PERIOD,
    { rows: { bowel_entries: [bowelRow({ has_blood: true })] } },
    { text: "You had a steady week. Dairy sometimes came before looser stools." },
  );

  assertEquals(res.status, 200);
  const saved = db.requests.find((r) => r.method === "POST")!.body as { ai_report_text: string };
  assert(saved.ai_report_text.endsWith(BLOOD_SAFETY_BLOCK));
  assertEquals(json.report.ai_report_text, saved.ai_report_text);
});

Deno.test("blood recorded and the model already advises a doctor: the text is stored unchanged", async () => {
  const reply = "Blood was recorded, so please see a doctor about it. Otherwise the week was steady.";
  const { db } = await run(PERIOD, { rows: { bowel_entries: [bowelRow({ has_blood: true })] } }, { text: reply });

  const saved = db.requests.find((r) => r.method === "POST")!.body as { ai_report_text: string };
  assertEquals(saved.ai_report_text, reply);
});

Deno.test("a model that says a doctor is unnecessary does not satisfy the blood rule", async () => {
  const { db } = await run(
    PERIOD,
    { rows: { bowel_entries: [bowelRow({ has_blood: true })] } },
    { text: "There is no need to see a doctor about this." },
  );

  const saved = db.requests.find((r) => r.method === "POST")!.body as { ai_report_text: string };
  assert(saved.ai_report_text.endsWith(BLOOD_SAFETY_BLOCK));
});

Deno.test("no blood recorded: no safety block is added", async () => {
  const { db } = await run(PERIOD, { rows: { bowel_entries: [bowelRow()] } });

  const saved = db.requests.find((r) => r.method === "POST")!.body as { ai_report_text: string };
  assertEquals(saved.ai_report_text, "A quiet week overall.");
});

Deno.test("blood in any single entry triggers the check, and the prompt flags it to the model", async () => {
  const { db, stub } = await run(PERIOD, {
    rows: {
      bowel_entries: [bowelRow({ id: "b1" }), bowelRow({ id: "b2" }), bowelRow({ id: "b3", has_blood: true })],
    },
  });

  const saved = db.requests.find((r) => r.method === "POST")!.body as { ai_report_text: string };
  assert(saved.ai_report_text.includes(BLOOD_SAFETY_BLOCK));
  assertStringIncludes(String(stub.requests[0].contents[0].parts[0].text), "includes at least one bowel entry with blood present");
});

Deno.test("only the compact summary reaches Gemini, never raw entries", async () => {
  const { stub } = await run(PERIOD, {
    rows: { bowel_entries: [bowelRow({ notes: "private note about my symptoms", id: "secret-id" })] },
  });

  const prompt = String(stub.requests[0].contents[0].parts[0].text);
  assert(!prompt.includes("private note about my symptoms"));
  assert(!prompt.includes("secret-id"));
  assertStringIncludes(prompt, '"bowelEntryCount":1');
});

Deno.test("scopes bowel entries to the period and widens food and water by the 48h lookback", async () => {
  const { db } = await run(PERIOD);

  const get = (table: string) => db.requests.find((r) => r.table === table && r.method === "GET")!;
  assertEquals(get("bowel_entries").params.getAll("timestamp"), [
    "gte.2025-03-01T00:00:00.000Z",
    "lte.2025-03-07T23:59:59.999Z",
  ]);
  for (const table of ["food_entries", "water_entries"]) {
    assertEquals(get(table).params.getAll("timestamp"), [
      "gte.2025-02-27T00:00:00.000Z",
      "lte.2025-03-07T23:59:59.999Z",
    ]);
  }
});

Deno.test("saves the report for the caller with the period, summary and model", async () => {
  const { json, db } = await run(PERIOD, { rows: { bowel_entries: [bowelRow(), bowelRow({ id: "b2" })] } });

  const saved = db.requests.find((r) => r.method === "POST")!.body as {
    user_id: string;
    period_start: string;
    period_end: string;
    model: string;
    summary_stats: { bowelEntryCount: number };
  };
  assertEquals(saved.user_id, "user-1");
  assertEquals(saved.period_start, "2025-03-01");
  assertEquals(saved.period_end, "2025-03-07");
  assertEquals(saved.model, "gemini-2.5-flash");
  assertEquals(saved.summary_stats.bowelEntryCount, 2);
  assertEquals(json.report.id, "report-1");
});

Deno.test("never stores Infinity: an unbounded lift is clamped before it is saved", async () => {
  const food = Array.from({ length: 6 }, (_, i) => ({
    id: `f${i}`,
    meal_name: "Milky tea",
    category: "Snack",
    timestamp: `2025-03-0${i + 1}T07:00:00Z`,
    total_calories: 50,
    food_ingredients: [{ id: `i${i}`, name: "Whole milk", amount: 100, unit: "ml", calories_per_100g: 50, calculated_calories: 50 }],
  }));
  const bowel = food.map((_, i) => bowelRow({ id: `b${i}`, timestamp: `2025-03-0${i + 1}T09:00:00Z`, bristol_type: 7 }));
  const { db, res } = await run(PERIOD, { rows: { food_entries: food, bowel_entries: bowel } });

  assertEquals(res.status, 200);
  const saved = db.requests.find((r) => r.method === "POST")!.body as { correlations: { lift: number }[] };
  assert(saved.correlations.length > 0, "fixture should surface correlations");
  for (const c of saved.correlations) assert(Number.isFinite(c.lift));
  assert(saved.correlations.some((c) => c.lift === 999));
});

Deno.test("returns the Gemini failure as JSON and saves nothing", async () => {
  const { res, json, db } = await run(PERIOD, {}, { status: 429, body: { error: { message: "quota exceeded", code: 429 } } } as never);

  assertEquals(res.status, 500);
  assertEquals(json.error, "quota exceeded");
  assertEquals(db.requests.filter((r) => r.method === "POST").length, 0);
});

Deno.test("an empty Gemini reply is an error, not a blank report", async () => {
  const { res, json, db } = await run(PERIOD, {}, { text: "   " });

  assertEquals(res.status, 500);
  assertStringIncludes(json.error, "empty report");
  assertEquals(db.requests.filter((r) => r.method === "POST").length, 0);
});

Deno.test("reports a save failure rather than pretending the report exists", async () => {
  const db = fakeSupabase({});
  const real = db.client.from.bind(db.client);
  (db.client as { from: unknown }).from = (table: string) =>
    table === "health_reports"
      ? {
        select: () => ({ eq: () => ({ gte: () => Promise.resolve({ count: 0, error: null }) }) }),
        insert: () => ({
          select: () => ({ single: () => Promise.resolve({ data: null, error: { message: "row violates policy" } }) }),
        }),
      }
      : real(table);
  const stub = stubGemini({ text: "Fine." });
  try {
    const res = await handleRequest(post(PERIOD), { supabase: db.client, userClaims: USER });

    assertEquals(res.status, 500);
    assertStringIncludes((await res.json()).error, "Failed to save report: row violates policy");
  } finally {
    stub.restore();
  }
});
