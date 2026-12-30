import { assertEquals, assertStringIncludes, assertThrows } from "@std/assert";
import { stubGemini } from "../_shared/testing.ts";
import { handleRequest } from "./index.ts";
import { parseIngredients } from "./gemini.ts";

const RICE = {
  name: "Brown rice",
  estimatedWeightG: 180,
  caloriesPer100g: 112,
  proteinPer100g: 2.6,
  carbsPer100g: 23,
  fatPer100g: 0.9,
  fiberPer100g: 1.8,
};

const post = (body: unknown) =>
  new Request("http://localhost/analyse-meal-photo", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });

const valid = { imageBase64: "AAAA", mimeType: "image/jpeg" };

async function call(request: Request, reply: Parameters<typeof stubGemini>[0] = { text: "[]" }) {
  const stub = stubGemini(reply);
  try {
    const res = await handleRequest(request);
    return { res, json: await res.json(), stub };
  } finally {
    stub.restore();
  }
}

Deno.test("returns the ingredients Gemini detected", async () => {
  const { res, json } = await call(post(valid), { text: JSON.stringify([RICE]) });

  assertEquals(res.status, 200);
  assertEquals(json, { ingredients: [RICE] });
});

Deno.test("an empty array from Gemini means no food was visible", async () => {
  const { res, json } = await call(post(valid), { text: "[]" });

  assertEquals(res.status, 200);
  assertEquals(json, { ingredients: [] });
});

Deno.test("sends the image and mime type to Gemini", async () => {
  const { stub } = await call(post({ imageBase64: "QUJD", mimeType: "image/png" }));

  const parts = stub.requests[0].contents[0].parts;
  assertEquals(parts[1], { inline_data: { mime_type: "image/png", data: "QUJD" } });
});

Deno.test("accepts a reply wrapped in markdown fences", async () => {
  const { json } = await call(post(valid), { text: "```json\n" + JSON.stringify([RICE]) + "\n```" });

  assertEquals(json.ingredients, [RICE]);
});

for (
  const [name, text] of [
    ["prose instead of JSON", "I can see rice and chicken on a plate."],
    ["truncated JSON", '[{"name":"Rice","caloriesPer100g":112'],
    ["a JSON object instead of an array", JSON.stringify({ ingredients: [RICE] })],
    ["a bare string", '"rice"'],
    ["null", "null"],
    ["an empty reply", ""],
  ] as const
) {
  Deno.test(`malformed Gemini reply (${name}) is an error, not "no food detected"`, async () => {
    const { res, json } = await call(post(valid), { text });

    assertEquals(res.status, 500);
    assertStringIncludes(json.error, "unreadable response");
  });
}

for (
  const [name, items] of [
    ["a missing name", [{ caloriesPer100g: 100 }]],
    ["a non-string name", [{ name: 5, caloriesPer100g: 100 }]],
    ["missing calories", [{ name: "Rice" }]],
    ["calories as text", [{ name: "Rice", caloriesPer100g: "112" }]],
    ["negative calories", [{ name: "Rice", caloriesPer100g: -5 }]],
    ["null entries", [null, 7, "x"]],
  ] as const
) {
  Deno.test(`drops array items with ${name}`, async () => {
    const { res, json } = await call(post(valid), { text: JSON.stringify([...items, RICE]) });

    assertEquals(res.status, 200);
    assertEquals(json.ingredients, [RICE]);
  });
}

Deno.test("parseIngredients throws on non-array JSON", () => {
  assertThrows(() => parseIngredients("{}"), Error, "unreadable response");
});

Deno.test("returns the Gemini API error message with a 500", async () => {
  const { res, json } = await call(post(valid), {
    status: 400,
    body: { error: { message: "API key not valid", code: 400 } },
  });

  assertEquals(res.status, 500);
  assertEquals(json.error, "API key not valid");
});

Deno.test("returns a network failure as JSON with a 500", async () => {
  const { res, json } = await call(post(valid), { throws: new Error("connection reset") });

  assertEquals(res.status, 500);
  assertEquals(json.error, "connection reset");
});

Deno.test("rejects anything but POST without calling Gemini", async () => {
  const { res, stub } = await call(new Request("http://localhost/x", { method: "GET" }));

  assertEquals(res.status, 405);
  assertEquals(stub.requests.length, 0);
});

for (
  const [name, body, status] of [
    ["invalid JSON", "{nope", 400],
    ["no image", { mimeType: "image/jpeg" }, 400],
    ["an empty image", { imageBase64: "", mimeType: "image/jpeg" }, 400],
    ["a non-string image", { imageBase64: 123, mimeType: "image/jpeg" }, 400],
    ["no mime type", { imageBase64: "AAAA" }, 400],
    ["a disallowed mime type", { imageBase64: "AAAA", mimeType: "application/pdf" }, 400],
    ["an svg", { imageBase64: "AAAA", mimeType: "image/svg+xml" }, 400],
    ["an oversized image", { imageBase64: "A".repeat(14_000_001), mimeType: "image/jpeg" }, 413],
  ] as const
) {
  Deno.test(`rejects ${name} with ${status} before calling Gemini`, async () => {
    const { res, stub } = await call(post(body));

    assertEquals(res.status, status);
    assertEquals(stub.requests.length, 0);
  });
}

Deno.test("accepts an image exactly at the size limit", async () => {
  const { res } = await call(post({ imageBase64: "A".repeat(14_000_000), mimeType: "image/webp" }));

  assertEquals(res.status, 200);
});

for (const mimeType of ["image/jpeg", "image/png", "image/webp", "image/gif"]) {
  Deno.test(`accepts ${mimeType}`, async () => {
    const { res } = await call(post({ imageBase64: "AAAA", mimeType }));

    assertEquals(res.status, 200);
  });
}

Deno.test("fails with a clear message when the GEMINI_API_KEY secret is missing", async () => {
  const stub = stubGemini({ text: "[]" });
  Deno.env.delete("GEMINI_API_KEY");
  try {
    const res = await handleRequest(post(valid));

    assertEquals(res.status, 500);
    assertStringIncludes((await res.json()).error, "GEMINI_API_KEY secret is not configured");
    assertEquals(stub.requests.length, 0);
  } finally {
    stub.restore();
  }
});
