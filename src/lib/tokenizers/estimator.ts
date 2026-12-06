/**
 * Offline fallback estimators.
 *
 * These are used when no exact tokenizer/API is available for a provider.
 * They start from a real BPE count (OpenAI's o200k_base via tiktoken, which is a
 * good proxy for modern subword vocabularies) and apply provider-specific ratios
 * observed on typical English prose and code. Expect roughly ±10–15% error.
 */

const CODE_HINT = /[{}();<>=]|=>|\bfunction\b|\bdef\b|\bclass\b|\bimport\b|```/g;

/** Fraction of "code-like" characters, 0–1. */
export function codeDensity(text: string): number {
  if (!text) return 0;
  const hits = text.match(CODE_HINT)?.length ?? 0;
  return Math.min(1, (hits * 6) / text.length);
}

/** Share of non-ASCII characters (CJK, emoji, accented text tokenize less efficiently). */
export function nonAsciiShare(text: string): number {
  if (!text) return 0;
  let n = 0;
  for (const ch of text) if (ch.codePointAt(0)! > 127) n++;
  return n / [...text].length;
}

/** Pure character-based heuristic, used only if tiktoken itself is unavailable. */
export function charHeuristic(text: string): number {
  if (!text.trim()) return 0;
  const words = text.trim().split(/\s+/).length;
  const byChars = text.length / 4;
  const byWords = words * 1.33;
  const base = (byChars + byWords) / 2;
  return Math.max(1, Math.round(base * (1 + nonAsciiShare(text))));
}

/**
 * Claude estimate. Anthropic's current tokenizer (introduced with Opus 4.7) produces
 * noticeably more tokens than o200k_base — roughly 1.2× on prose and up to ~1.35× on code.
 */
export function estimateClaude(o200kTokens: number, text: string): number {
  if (o200kTokens === 0) return 0;
  const ratio = 1.2 + 0.15 * codeDensity(text) + 0.1 * nonAsciiShare(text);
  return Math.max(1, Math.round(o200kTokens * ratio));
}

/**
 * Gemini estimate. Gemini's SentencePiece vocabulary (256k entries) lands close to
 * o200k_base on English; slightly higher on code/whitespace-heavy text.
 */
export function estimateGemini(o200kTokens: number, text: string): number {
  if (o200kTokens === 0) return 0;
  const ratio = 1.03 + 0.08 * codeDensity(text);
  return Math.max(1, Math.round(o200kTokens * ratio));
}
