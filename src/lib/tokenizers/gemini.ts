import { GoogleGenAI } from "@google/genai";
import { getApiKey, getModel, UPSTREAM_TIMEOUT_MS } from "../config";
import { describeError, withTimeout } from "../errors";
import { estimateGemini } from "./estimator";
import type { ProviderCount } from "./types";

/**
 * Gemini token count.
 * - With GEMINI_API_KEY: exact count from the official models.countTokens endpoint (free).
 * - Without a key: estimate derived from o200k_base.
 */
export async function countGemini(text: string, o200kTokens: number): Promise<ProviderCount> {
  const model = getModel("gemini");
  const apiKey = getApiKey("gemini");
  const estimate = (): ProviderCount => ({
    tokens: estimateGemini(o200kTokens, text),
    source: "estimate",
    method: "Estimated from o200k_base × Gemini ratio (~1.03–1.1×)",
    model,
  });

  if (!apiKey || !text.trim()) return estimate();

  try {
    const ai = new GoogleGenAI({ apiKey });
    const res = await withTimeout(
      ai.models.countTokens({ model, contents: text }),
      UPSTREAM_TIMEOUT_MS,
      "Gemini countTokens",
    );
    if (typeof res.totalTokens !== "number") throw new Error("countTokens returned no totalTokens");
    return { tokens: res.totalTokens, source: "exact-api", method: "Gemini countTokens API", model };
  } catch (err) {
    return { ...estimate(), warning: `Gemini countTokens failed, using estimate: ${describeError(err)}` };
  }
}
