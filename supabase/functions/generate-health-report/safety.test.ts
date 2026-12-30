import { assert, assertEquals, assertFalse } from "@std/assert";
import { BLOOD_SAFETY_BLOCK, ensureBloodCallout, mentionsDoctorAdvice } from "./safety.ts";

const DISCLAIMER =
  "This report is not medical advice. It highlights statistical patterns only, and correlation does not imply causation.";

const FIRM_ADVICE = [
  "Please see a doctor about the blood you recorded.",
  "Blood was recorded, so you should speak to your GP soon.",
  "I recommend you consult a doctor.",
  "Please contact your doctor as soon as you can.",
  "Seek medical attention about this.",
  "Get this checked out by a physician.",
  "Talk to a healthcare professional.",
  "Blood was logged.\nPlease see a doctor.",
];

const NOT_ADVICE = [
  "",
  DISCLAIMER,
  "You drank less water than usual, and dairy showed up before several loose stools.",
  "There is no need to see a doctor about this.",
  "You may want to see a doctor if it continues.",
  "Consider whether to see a doctor.",
  "A doctor would not be able to tell from this report alone.",
  "Seeing a doctor is not necessary.",
  "Do not see a doctor yet.",
];

for (const text of FIRM_ADVICE) {
  Deno.test(`mentionsDoctorAdvice accepts firm advice: ${JSON.stringify(text)}`, () => {
    assert(mentionsDoctorAdvice(text));
  });
}

for (const text of NOT_ADVICE) {
  Deno.test(`mentionsDoctorAdvice rejects text without firm advice: ${JSON.stringify(text)}`, () => {
    assertFalse(mentionsDoctorAdvice(text));
  });
}

Deno.test("ensureBloodCallout leaves the text alone when no blood was recorded", () => {
  for (const text of [...FIRM_ADVICE, ...NOT_ADVICE]) assertEquals(ensureBloodCallout(text, false), text);
});

Deno.test("ensureBloodCallout leaves a report that already advises a doctor untouched", () => {
  for (const text of FIRM_ADVICE) assertEquals(ensureBloodCallout(text, true), text);
});

Deno.test("ensureBloodCallout appends the fixed block when blood was recorded and advice is missing", () => {
  for (const text of NOT_ADVICE) {
    const result = ensureBloodCallout(text, true);

    assert(result.endsWith(BLOOD_SAFETY_BLOCK), `block missing for ${JSON.stringify(text)}`);
    assert(result.startsWith(text));
    assert(mentionsDoctorAdvice(result));
  }
});

Deno.test("the fixed safety block itself counts as doctor advice, so the check is idempotent", () => {
  assert(mentionsDoctorAdvice(BLOOD_SAFETY_BLOCK));
  const once = ensureBloodCallout("A quiet week.", true);

  assertEquals(ensureBloodCallout(once, true), once);
});

Deno.test("a disclaimer that mentions medical advice is not mistaken for a doctor call-out", () => {
  const result = ensureBloodCallout(DISCLAIMER, true);

  assert(result.includes(BLOOD_SAFETY_BLOCK));
});
