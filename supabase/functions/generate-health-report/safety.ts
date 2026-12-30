// Deterministic backstop for the one rule the prompt cannot guarantee: blood recorded means the
// report tells the user to see a doctor. Errs towards appending the fixed block: a redundant
// block is harmless, a missing one is not.

export const BLOOD_SAFETY_BLOCK =
  "⚠️ Important: blood was recorded in at least one bowel entry during this period. Please see a doctor to get this checked out — this is not something an AI report can assess.";

const ADVICE =
  /\b(see(ing)?|visit(ing)?|consult(ing)?|contact(ing)?|call(ing)?|speak(ing)? (to|with)|talk(ing)? (to|with)|seek(ing)?|check(ed)? (out )?(with|by)|get(ting)? (this|it|that|these|them) (checked|looked at|assessed|seen))\b[^.!?\n]{0,60}?\b(doctor|gp|physician|clinician|healthcare (professional|provider)|medical (professional|attention|advice|help))\b/i;

// Any of these earlier in the same sentence means it is negated, conditional or hedged, so it is not firm advice.
const NEGATING_OR_HEDGING =
  /\b(no|not|never|without|unnecessary|cannot|need not|may|might|could|consider|whether|if|unless|optional(ly)?)\b|n't/i;

// "Seeing a doctor is not necessary": the negation follows the matched phrase directly.
const NEGATED_AFTER = /^\s*,?\s*(is|are|would be|will be)\s+(not|unnecessary)\b|^\s*(isn't|aren't)\b/i;

/** True when a sentence firmly tells the reader to see or contact a doctor. */
export function mentionsDoctorAdvice(text: string): boolean {
  return text.split(/(?<=[.!?])\s+|\n+/).some((sentence) => {
    const match = ADVICE.exec(sentence);
    if (match === null) return false;
    const before = sentence.slice(0, match.index);
    const after = sentence.slice(match.index + match[0].length);
    return !NEGATING_OR_HEDGING.test(before) && !NEGATED_AFTER.test(after);
  });
}

/** Returns the report text, with the fixed safety block appended when blood was recorded and the text lacks doctor advice. */
export function ensureBloodCallout(text: string, hasBlood: boolean): string {
  if (!hasBlood || mentionsDoctorAdvice(text)) return text;
  return `${text}\n\n${BLOOD_SAFETY_BLOCK}`;
}
