import { assertEquals, assertStringIncludes } from "@std/assert";
import { generateReportText } from "./gemini.ts";

async function urlRequestedWith(baseUrl: string | undefined): Promise<string> {
  const realFetch = globalThis.fetch;
  const realKey = Deno.env.get("GEMINI_API_KEY");
  const realBase = Deno.env.get("GEMINI_BASE_URL");
  let requested = "";
  Deno.env.set("GEMINI_API_KEY", "test-key");
  if (baseUrl === undefined) Deno.env.delete("GEMINI_BASE_URL");
  else Deno.env.set("GEMINI_BASE_URL", baseUrl);
  globalThis.fetch = (input) => {
    requested = input instanceof Request ? input.url : String(input);
    return Promise.resolve(Response.json({ candidates: [{ content: { parts: [{ text: "ok" }] } }] }));
  };
  try {
    await generateReportText({}, false);
    return requested;
  } finally {
    globalThis.fetch = realFetch;
    if (realKey === undefined) Deno.env.delete("GEMINI_API_KEY");
    else Deno.env.set("GEMINI_API_KEY", realKey);
    if (realBase === undefined) Deno.env.delete("GEMINI_BASE_URL");
    else Deno.env.set("GEMINI_BASE_URL", realBase);
  }
}

Deno.test("calls Gemini at the default host when GEMINI_BASE_URL is unset", async () => {
  const url = await urlRequestedWith(undefined);

  assertStringIncludes(url, "https://generativelanguage.googleapis.com/v1beta/models/");
});

Deno.test("sends the request to GEMINI_BASE_URL when it is set", async () => {
  const url = await urlRequestedWith("http://host.docker.internal:54399");

  assertEquals(url.startsWith("http://host.docker.internal:54399/v1beta/models/"), true);
});
