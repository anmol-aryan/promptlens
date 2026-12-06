import Anthropic from "@anthropic-ai/sdk";
import { GoogleGenAI } from "@google/genai";
import OpenAI from "openai";
import { getApiKey, getModel, UPSTREAM_TIMEOUT_MS } from "../config";
import { withTimeout } from "../errors";
import type { PromptIssue, Provider, TaskType } from "../types";

export interface LlmOptimization {
  optimized: string;
  improvements: string[];
  model: string;
}

const SYSTEM_PROMPT = `You are PromptLens, an expert prompt engineer. You rewrite a user's prompt so that any large language model (Gemini, GPT, Claude) produces a better, more predictable answer.

Rewrite rules:
- Preserve the user's intent and every concrete fact, name, number, and piece of input data exactly. Never invent facts about the user's situation.
- Remove filler, politeness padding, and repetition.
- Resolve ambiguity by turning subjective words into measurable requirements.
- Add what is missing: a fitting role, the goal/audience, constraints (scope, length, edge cases), and an explicit output format.
- Where only the user can supply a detail (e.g. their programming language or audience), insert a short [bracketed placeholder] with an example.
- Put any source material the user supplied inside a clearly delimited block (e.g. <input>...</input>).
- Use concise markdown headings or bullets when it helps; do not pad. A short prompt may get longer if context was missing; a bloated prompt should get shorter.
- Write the rewritten prompt in the same language as the original.

Respond with ONLY a JSON object, no markdown fences, matching:
{"optimized_prompt": string, "improvements": string[]}
"improvements" has 3–6 concise bullet points, each explaining WHY a change makes the prompt better.`;

function userMessage(prompt: string, task: TaskType, issues: PromptIssue[]): string {
  const found = issues.length
    ? issues.map((i) => `- ${i.title}: ${i.detail}`).join("\n")
    : "- (none detected automatically)";
  return `Task category: ${task}

Weaknesses detected by static analysis (verify, don't assume):
${found}

Original prompt to rewrite:
<original_prompt>
${prompt}
</original_prompt>`;
}

const JSON_SCHEMA = {
  type: "object",
  properties: {
    optimized_prompt: { type: "string" },
    improvements: { type: "array", items: { type: "string" } },
  },
  required: ["optimized_prompt", "improvements"],
  additionalProperties: false,
} as const;

/** Parse the model's JSON, tolerating code fences or leading prose. */
export function parseOptimizationJson(raw: string): { optimized: string; improvements: string[] } {
  let text = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start >= 0 && end > start) text = text.slice(start, end + 1);
  const parsed = JSON.parse(text) as { optimized_prompt?: unknown; improvements?: unknown };
  const optimized = typeof parsed.optimized_prompt === "string" ? parsed.optimized_prompt.trim() : "";
  if (!optimized) throw new Error("Model response did not include an optimized_prompt");
  const improvements = Array.isArray(parsed.improvements)
    ? parsed.improvements.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((s) => s.trim())
    : [];
  return { optimized, improvements };
}

// Models that accept Anthropic's server-side refusal fallbacks.
const FALLBACK_CAPABLE = /^claude-(opus-5|opus-5-5|sonnet-5-5|fable-5-1|fable-5-2)$/;

async function optimizeWithAnthropic(system: string, user: string): Promise<LlmOptimization> {
  const model = getModel("anthropic");
  const client = new Anthropic({ apiKey: getApiKey("anthropic"), maxRetries: 1 });
  const useFallbacks = FALLBACK_CAPABLE.test(model);

  const response = await withTimeout(
    client.beta.messages.create({
      model,
      max_tokens: 16000,
      system,
      messages: [{ role: "user", content: user }],
      output_config: {
        effort: "medium",
        format: { type: "json_schema", schema: JSON_SCHEMA },
      },
      ...(useFallbacks ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
    }),
    UPSTREAM_TIMEOUT_MS * 2,
    "Anthropic optimization",
  );

  if (response.stop_reason === "refusal") {
    throw new Error("Claude declined to rewrite this prompt (refusal).");
  }
  if (response.stop_reason === "max_tokens") {
    throw new Error("Claude's response was cut off (max_tokens).");
  }
  const text = response.content
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("")
    .trim();
  return { ...parseOptimizationJson(text), model: response.model ?? model };
}

async function optimizeWithOpenAI(system: string, user: string): Promise<LlmOptimization> {
  const model = getModel("openai");
  const client = new OpenAI({ apiKey: getApiKey("openai"), maxRetries: 1 });
  const completion = await withTimeout(
    client.chat.completions.create({
      model,
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
      response_format: { type: "json_object" },
    }),
    UPSTREAM_TIMEOUT_MS * 2,
    "OpenAI optimization",
  );
  const choice = completion.choices[0];
  const text = choice?.message?.content ?? "";
  if (!text) {
    throw new Error(choice?.message?.refusal ? `OpenAI refused: ${choice.message.refusal}` : "OpenAI returned an empty response");
  }
  return { ...parseOptimizationJson(text), model: completion.model ?? model };
}

async function optimizeWithGemini(system: string, user: string): Promise<LlmOptimization> {
  const model = getModel("gemini");
  const ai = new GoogleGenAI({ apiKey: getApiKey("gemini") });
  const response = await withTimeout(
    ai.models.generateContent({
      model,
      contents: user,
      config: {
        systemInstruction: system,
        responseMimeType: "application/json",
        responseJsonSchema: JSON_SCHEMA,
      },
    }),
    UPSTREAM_TIMEOUT_MS * 2,
    "Gemini optimization",
  );
  const text = response.text ?? "";
  if (!text) throw new Error("Gemini returned an empty response (possibly blocked by safety filters)");
  return { ...parseOptimizationJson(text), model };
}

export async function optimizeWithLlm(
  provider: Provider,
  prompt: string,
  task: TaskType,
  issues: PromptIssue[],
): Promise<LlmOptimization> {
  const user = userMessage(prompt, task, issues);
  switch (provider) {
    case "anthropic":
      return optimizeWithAnthropic(SYSTEM_PROMPT, user);
    case "openai":
      return optimizeWithOpenAI(SYSTEM_PROMPT, user);
    case "gemini":
      return optimizeWithGemini(SYSTEM_PROMPT, user);
  }
}
