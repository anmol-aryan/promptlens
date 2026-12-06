import type { Provider } from "./types";

/**
 * Pricing constants — USD per 1 MILLION input tokens.
 * Edit these to match the models/prices you actually use; LLM pricing changes often.
 * Verify current prices at:
 *   - https://ai.google.dev/gemini-api/docs/pricing
 *   - https://openai.com/api/pricing
 *   - https://www.anthropic.com/pricing (Claude Opus 5.5: $4 / 1M input)
 */
export const INPUT_PRICE_PER_MILLION: Record<Provider, number> = {
  gemini: 0.3,
  openai: 0.25,
  anthropic: 4.0,
};

export const PROVIDER_LABELS: Record<Provider, string> = {
  gemini: "Gemini",
  openai: "ChatGPT (OpenAI)",
  anthropic: "Claude (Anthropic)",
};

export const ALL_PROVIDERS: Provider[] = ["gemini", "openai", "anthropic"];

/** Default model IDs; override with GEMINI_MODEL / OPENAI_MODEL / ANTHROPIC_MODEL. */
export function getModel(provider: Provider): string {
  switch (provider) {
    case "gemini":
      return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
    case "openai":
      return process.env.OPENAI_MODEL?.trim() || "gpt-5-mini";
    case "anthropic":
      return process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5";
  }
}

export function getApiKey(provider: Provider): string | undefined {
  const raw =
    provider === "gemini"
      ? process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY
      : provider === "openai"
        ? process.env.OPENAI_API_KEY
        : process.env.ANTHROPIC_API_KEY;
  const key = raw?.trim();
  // Treat obvious placeholders as "not configured".
  if (!key || /^(your|xxx|<|changeme|sk-\.\.\.)/i.test(key)) return undefined;
  return key;
}

export function hasKey(provider: Provider): boolean {
  return Boolean(getApiKey(provider));
}

/** Order in which LLM providers are tried for optimization. */
export function optimizerOrder(): Provider[] {
  const preferred = process.env.OPTIMIZER_PROVIDER?.trim().toLowerCase() as Provider | undefined;
  const base: Provider[] = ["anthropic", "openai", "gemini"];
  if (preferred && base.includes(preferred)) {
    return [preferred, ...base.filter((p) => p !== preferred)];
  }
  return base;
}

/** Hard cap on prompt size accepted by the API routes (characters). */
export const MAX_PROMPT_CHARS = 100_000;

/** Timeout for any single upstream API call (ms). */
export const UPSTREAM_TIMEOUT_MS = 45_000;
