import { NextResponse } from "next/server";
import { detectIssues } from "@/lib/analyzer";
import { getModel, hasKey, optimizerOrder, PROVIDER_LABELS } from "@/lib/config";
import { describeError } from "@/lib/errors";
import { optimizeWithLlm } from "@/lib/optimizer/llm";
import { ruleBasedOptimize } from "@/lib/optimizer/ruleBased";
import { countTokens } from "@/lib/tokenizers";
import type { ApiError, OptimizationResult, Provider } from "@/lib/types";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Invalid JSON body." }, { status: 400 });
  }
  const v = validateBody(body);
  if (!v.ok) return NextResponse.json<ApiError>({ error: v.error, hint: v.hint }, { status: 400 });
  const { prompt, providers, task } = v.value;

  try {
    const issues = detectIssues(prompt, task);

    // Prefer the selected model's provider when the user picked one, then the configured order.
    const order: Provider[] = optimizerOrder();
    if (providers.length === 1) order.sort((a, b) => (a === providers[0] ? -1 : b === providers[0] ? 1 : 0));
    const candidates = order.filter(hasKey);

    let optimized: string | null = null;
    let improvements: string[] = [];
    let engine: OptimizationResult["engine"] = "rule-based";
    let engineModel = "PromptLens heuristics v1";
    const failures: string[] = [];

    for (const provider of candidates) {
      try {
        const out = await optimizeWithLlm(provider, prompt, task, issues);
        optimized = out.optimized;
        improvements = out.improvements;
        engine = provider;
        engineModel = out.model || getModel(provider);
        break;
      } catch (err) {
        const msg = `${PROVIDER_LABELS[provider]}: ${describeError(err)}`;
        console.warn("[/api/optimize] provider failed —", msg);
        failures.push(msg);
      }
    }

    if (optimized === null) {
      const rb = ruleBasedOptimize(prompt, task, issues);
      optimized = rb.optimized;
      improvements = rb.improvements;
    }

    let notice: string | undefined;
    if (candidates.length === 0) {
      notice =
        "Demo mode: no LLM API key is configured, so the built-in rule-based optimizer was used. Add a key to .env.local for AI-powered rewrites.";
    } else if (failures.length) {
      notice =
        engine === "rule-based"
          ? `All configured LLM providers failed, so the rule-based optimizer was used. ${failures.join(" | ")}`
          : `Fell back to ${PROVIDER_LABELS[engine as Provider]} after: ${failures.join(" | ")}`;
    }

    const [before, after] = await Promise.all([countTokens(prompt, providers), countTokens(optimized, providers)]);

    return NextResponse.json<OptimizationResult>({
      original: prompt,
      optimized,
      improvements,
      issues,
      engine,
      engineModel,
      notice,
      before,
      after,
    });
  } catch (err) {
    console.error("[/api/optimize]", err);
    return NextResponse.json<ApiError>(
      { error: "Optimization failed unexpectedly.", hint: describeError(err) },
      { status: 500 },
    );
  }
}
