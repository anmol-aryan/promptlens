import { getModel, INPUT_PRICE_PER_MILLION, PROVIDER_LABELS } from "../config";
import type { Provider, TokenCount } from "../types";
import { countClaude } from "./anthropic";
import { countGemini } from "./gemini";
import { countOpenAI } from "./openai";
import type { ProviderCount } from "./types";

function toTokenCount(provider: Provider, c: ProviderCount): TokenCount {
  const price = INPUT_PRICE_PER_MILLION[provider];
  const costUsd = (c.tokens / 1_000_000) * price;
  return {
    provider,
    providerLabel: PROVIDER_LABELS[provider],
    model: c.model,
    tokens: c.tokens,
    source: c.source,
    method: c.method,
    warning: c.warning,
    pricePerMillionInput: price,
    costUsd,
    costPer1kCallsUsd: costUsd * 1000,
  };
}

/** Count tokens for the requested providers. Never throws: failures degrade to estimates. */
export async function countTokens(text: string, providers: Provider[]): Promise<TokenCount[]> {
  const openai = countOpenAI(text);
  const o200k = openai.tokens;

  const tasks = providers.map(async (provider): Promise<TokenCount> => {
    switch (provider) {
      case "openai":
        return toTokenCount("openai", {
          tokens: openai.tokens,
          source: openai.exact ? "exact-local" : "estimate",
          method: openai.method,
          model: getModel("openai"),
        });
      case "anthropic":
        return toTokenCount("anthropic", await countClaude(text, o200k));
      case "gemini":
        return toTokenCount("gemini", await countGemini(text, o200k));
    }
  });

  return Promise.all(tasks);
}
