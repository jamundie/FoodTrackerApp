// Gemini text generation for the health report narrative. The raw REST call lives in
// ../_shared/gemini.ts; this file owns the prompt and report-specific handling.
import { GEMINI_MODEL, generateContent } from "../_shared/gemini.ts";

const SAFETY_FRAMING = `IMPORTANT — include all of the following in your response, worded naturally:
- This report is not medical advice. It highlights statistical patterns only.
- Correlation does not imply causation — an observed pattern does not mean a food or drink caused a symptom.
- If the data includes any bowel entry with blood present, you MUST clearly recommend the user see a doctor, regardless of how you would otherwise phrase the report. This call-out is mandatory and must not be downplayed or omitted.`;

function buildPrompt(payload: unknown, hasBlood: boolean): string {
  return `You are a health-tracking assistant writing a short, friendly report for a user reviewing their own food, water, and bowel-movement data over a period of time.

You are given a pre-computed JSON summary of statistics and correlations — never raw entry logs. Do not invent data outside this payload. Do not attempt to compute your own correlations; only narrate the ones provided.

${SAFETY_FRAMING}

${hasBlood ? "NOTE: This period's data includes at least one bowel entry with blood present. The doctor call-out above is required in your response." : ""}

Write a short, plain-English summary (roughly 100-200 words) in 2-3 short paragraphs, as if explaining to a friend:
1. How the period went overall — what they typically ate and drank and how their bowel health looked, in everyday words (e.g. "you drank a bit less water than usual"). Do not list statistics, macro breakdowns, Bristol scale distributions or percentages.
2. The one to three most meaningful patterns from the correlations, in plain language with the appropriate caveats. You may cite at most one or two key numbers (e.g. "this happened 22 times") to show where a conclusion came from; never quote lift values or rates.
3. The mandatory safety framing above, kept brief.

Do not use markdown, headings, tables or bullet lists.

Data:
${JSON.stringify(payload)}`;
}

/** Generates the AI report text from a compact stats/correlation payload. Never receives raw entries. */
export async function generateReportText(
  payload: unknown,
  hasBlood: boolean,
): Promise<{ text: string; model: string }> {
  const raw = await generateContent([{ text: buildPrompt(payload, hasBlood) }], {
    temperature: 0.4,
    maxOutputTokens: 1024,
  });

  const text = raw.trim();
  if (!text) throw new Error("Gemini returned an empty report");

  return { text, model: GEMINI_MODEL };
}
