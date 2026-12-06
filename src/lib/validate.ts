import { ALL_PROVIDERS, MAX_PROMPT_CHARS } from "./config";
import type { ModelChoice, Provider, TaskType } from "./types";

const TASKS: TaskType[] = ["general", "coding", "summarization", "analysis", "creative", "system"];

export interface ValidInput {
  prompt: string;
  providers: Provider[];
  task: TaskType;
}

export type Validation = { ok: true; value: ValidInput } | { ok: false; error: string; hint?: string };

export function validateBody(body: unknown, { requireText = true } = {}): Validation {
  if (!body || typeof body !== "object") {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const b = body as Record<string, unknown>;
  const prompt = typeof b.prompt === "string" ? b.prompt : "";
  if (requireText && !prompt.trim()) {
    return { ok: false, error: "Please enter a prompt first.", hint: "Or click one of the sample prompts to try the app." };
  }
  if (prompt.length > MAX_PROMPT_CHARS) {
    return {
      ok: false,
      error: `Prompt is too long (${prompt.length.toLocaleString()} characters).`,
      hint: `The limit is ${MAX_PROMPT_CHARS.toLocaleString()} characters.`,
    };
  }
  const model = (typeof b.model === "string" ? b.model : "all") as ModelChoice;
  const providers: Provider[] = model === "all" || !ALL_PROVIDERS.includes(model as Provider) ? ALL_PROVIDERS : [model as Provider];
  const task = TASKS.includes(b.task as TaskType) ? (b.task as TaskType) : "general";
  return { ok: true, value: { prompt, providers, task } };
}
