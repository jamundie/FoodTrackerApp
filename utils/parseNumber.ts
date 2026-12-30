/** Far above any real quantity, and keeps amount x per-100g products finite. */
export const MAX_INPUT_VALUE = 1_000_000;

/** Parses user-typed text to a finite number in [0, MAX_INPUT_VALUE], or undefined for blank, malformed, negative or out-of-range input. */
export const parseNonNegative = (text: string | undefined): number | undefined => {
  if (!text) return undefined;
  const value = parseFloat(text);
  return Number.isFinite(value) && value >= 0 && value <= MAX_INPUT_VALUE ? value : undefined;
};
