// Shared Gemini REST call for the edge functions. The key comes from the GEMINI_API_KEY Edge
// Function secret (never EXPO_PUBLIC_*), so it is not extractable from the app bundle (TDR-021).
export const GEMINI_MODEL = "gemini-2.5-flash";
const DEFAULT_GEMINI_BASE_URL = "https://generativelanguage.googleapis.com";

type Part = { text: string } | { inline_data: { mime_type: string; data: string } };

type GenerationConfig = {
  temperature: number;
  maxOutputTokens: number;
};

type GeminiResponse = {
  candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  error?: { message: string; code: number };
};

/** Calls Gemini generateContent and returns the first text part ("" when the model returned none). */
export async function generateContent(parts: Part[], config: GenerationConfig): Promise<string> {
  const apiKey = Deno.env.get("GEMINI_API_KEY") ?? "";
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY secret is not configured. Run: supabase secrets set GEMINI_API_KEY=...");
  }

  const baseUrl = Deno.env.get("GEMINI_BASE_URL") ?? DEFAULT_GEMINI_BASE_URL;
  const response = await fetch(
    `${baseUrl}/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        // thinkingBudget: 0 disables 2.5 Flash's internal "thinking" tokens, which otherwise eat
        // into maxOutputTokens and can truncate the visible text.
        generationConfig: { ...config, thinkingConfig: { thinkingBudget: 0 } },
      }),
    },
  );

  const json: GeminiResponse = await response.json();
  if (!response.ok || json.error) {
    throw new Error(json.error?.message ?? `Gemini API error ${response.status}`);
  }

  return json.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}
