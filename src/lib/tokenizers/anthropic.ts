import Anthropic from "@anthropic-ai/sdk";
import { getApiKey, getModel, UPSTREAM_TIMEOUT_MS } from "../config";
import { describeError, withTimeout } from "../errors";
import { estimateClaude } from "./estimator";
import type { ProviderCount } from "./types";

/**
 * Claude token count.
 * - With ANTHROPIC_API_KEY: exact count from the official count_tokens endpoint (free).
 *   Note: the API counts the whole user message, so it includes a few framing tokens.
 * - Without a key: estimate derived from o200k_base.
 */
export async function countClaude(text: string, o200kTokens: number): Promise<ProviderCount> {
  const model = getModel("anthropic");
  const apiKey = getApiKey("anthropic");
  const estimate = (): ProviderCount => ({
    tokens: estimateClaude(o200kTokens, text),
    source: "estimate",
    method: "Estimated from o200k_base × Claude ratio (~1.2–1.35×)",
    model,
  });

  if (!apiKey || !text.trim()) return estimate();

  try {
    const client = new Anthropic({ apiKey, maxRetries: 1 });
    const res = await withTimeout(
      client.messages.countTokens({ model, messages: [{ role: "user", content: text }] }),
      UPSTREAM_TIMEOUT_MS,
      "Anthropic count_tokens",
    );
    return {
      tokens: res.input_tokens,
      source: "exact-api",
      method: "Anthropic count_tokens API (includes message framing)",
      model,
    };
  } catch (err) {
    return { ...estimate(), warning: `Claude count_tokens failed, using estimate: ${describeError(err)}` };
  }
}
