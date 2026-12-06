import { FILLER_PHRASES, splitSentences } from "../analyzer";
import type { PromptIssue, TaskType } from "../types";

/**
 * Deterministic, offline prompt optimizer. Used when no LLM API key is configured
 * (or every configured provider failed). It never calls the network.
 *
 * Strategy:
 *  1. Separate instructions from embedded input data (articles, code, tables…).
 *  2. Strip filler/politeness phrases and near-duplicate sentences.
 *  3. Re-assemble into a structured prompt (Role → Task → Context → Requirements →
 *     Output format → Input), filling gaps with task-appropriate defaults and
 *     [bracketed placeholders] for facts only the user knows.
 */

interface RoleSpec {
  role: string;
  requirements: string[];
  format: string[];
}

const TASK_SPECS: Record<TaskType, RoleSpec> = {
  general: {
    role: "a knowledgeable, precise assistant",
    requirements: [
      "Answer the question directly first, then add supporting detail.",
      "State any assumptions you make.",
      "If information is missing, say what is needed instead of guessing.",
    ],
    format: ["A one-sentence direct answer.", "Supporting details as 3–5 concise bullet points."],
  },
  coding: {
    role: "a senior software engineer who writes clean, well-tested, production-ready code",
    requirements: [
      "Language/runtime: [e.g. TypeScript 5 on Node 20 / Python 3.12].",
      "Inputs and outputs: [describe the data types, e.g. an array of objects sorted by a given key].",
      "Prefer clarity and correctness; state time and space complexity.",
      "Handle edge cases (empty input, duplicates, invalid values) explicitly.",
      "Do not use external dependencies unless necessary; justify any you use.",
    ],
    format: [
      "A single code block containing the complete implementation.",
      "A short usage example.",
      "2–4 bullets explaining key design decisions and complexity.",
    ],
  },
  summarization: {
    role: "an expert editor who writes concise, faithful summaries",
    requirements: [
      "Length: 3–5 bullet points, max 120 words total.",
      "Include only claims supported by the source text — no outside facts or opinions.",
      "Preserve key numbers, names, and conclusions.",
      "Audience: [e.g. busy executives / students] — use plain language.",
    ],
    format: ["A one-sentence TL;DR.", "Then 3–5 bullet points of key takeaways."],
  },
  analysis: {
    role: "a senior data analyst",
    requirements: [
      "Compute concrete metrics (e.g. period-over-period change in %, overall trend, outliers).",
      "Identify the most likely drivers and clearly label speculation as such.",
      "Goal/decision this analysis supports: [e.g. planning next year's budget].",
      "Flag any data that is missing to reach a confident conclusion.",
    ],
    format: [
      "**Verdict** — one sentence (good / mixed / concerning, and why).",
      "**Key metrics** — a small markdown table.",
      "**Insights** — 3–5 bullets.",
      "**Recommended next steps** — 2–3 bullets.",
    ],
  },
  creative: {
    role: "an award-winning fiction writer",
    requirements: [
      "Genre and tone: [e.g. heartfelt science fiction, hopeful tone].",
      "Length: about [500] words.",
      "Audience: [e.g. young adults].",
      "Include a clear arc (setup, conflict, resolution) and at least one vivid sensory detail per scene.",
      "Avoid clichés and generic phrasing.",
    ],
    format: ["A title on its own line.", "The story in prose paragraphs, no commentary before or after."],
  },
  system: {
    role: "",
    requirements: [
      "Scope: only answer questions about [product name] — its features, account, and billing.",
      "If a request is out of scope, say so briefly and point the user to [support URL/email].",
      "If you don't know an answer, say so; never invent features, prices, or policies.",
      "Escalate to a human when the user reports a bug, a billing dispute, or is frustrated.",
      "Never ask for passwords or full payment details.",
    ],
    format: [
      "Friendly, professional, and concise — usually 2–5 sentences.",
      "Use numbered steps for instructions.",
      "End with a short check-in question when the issue may not be fully resolved.",
    ],
  },
};

const INPUT_LABEL = /^(article|text|input|data|code|document|email|transcript|context|passage|content|story|notes?)\s*:/im;

/** Split a prompt into instruction text and embedded input data. */
export function splitInstructionAndInput(text: string): { instruction: string; input: string } {
  const fence = text.indexOf("```");
  if (fence > 0) return { instruction: text.slice(0, fence).trim(), input: text.slice(fence).trim() };

  const labelMatch = INPUT_LABEL.exec(text);
  if (labelMatch && labelMatch.index > 0) {
    return {
      instruction: text.slice(0, labelMatch.index).trim(),
      input: text.slice(labelMatch.index + labelMatch[0].length).trim(),
    };
  }

  const parts = text.split(/\n\s*\n/);
  if (parts.length > 1) {
    const rest = parts.slice(1).join("\n\n").trim();
    if (rest.length > 80 && rest.length > parts[0].length) {
      return { instruction: parts[0].trim(), input: rest };
    }
  }
  return { instruction: text.trim(), input: "" };
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Remove filler phrases and tidy punctuation. */
export function stripFiller(text: string): string {
  let out = text.replace(/\bfor me\b/gi, "");
  for (const phrase of FILLER_PHRASES) {
    const re = new RegExp(`(^|[^A-Za-z])${escapeRegex(phrase)}(?=[^A-Za-z]|$)`, "gi");
    out = out.replace(re, "$1");
  }
  return out
    .replace(/\s+([,.!?;:])/g, "$1")
    .replace(/([,;:])\s*([,.!?])/g, "$2")
    .replace(/^[\s,.;:!-]+/gm, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s*,\s*\./g, ".")
    .replace(/\.{2,}/g, ".")
    .replace(/([.!?])\s*[.!?]+/g, "$1")
    .trim();
}

const VAGUE_SENTENCE = /\b(good|nice|better|great|fast|easy to understand|not too (long|short)|what's going on|properly|helpful)\b/i;
const HAS_DATA = /\d|["“”'`]|\w:\s/;

/**
 * Drop sentences that carry no instruction value once filler is gone:
 * fragments (< 2 words) and, after the first sentence, subjective quality
 * statements ("It should be good") that the Requirements section replaces with
 * measurable criteria. Sentences containing data (numbers, quotes, labels) are kept.
 */
export function dropVagueSentences(text: string): { text: string; dropped: string[] } {
  const sentences = splitSentences(text);
  const kept: string[] = [];
  const dropped: string[] = [];
  sentences.forEach((s) => {
    const words = s.match(/[A-Za-z0-9]+/g) ?? [];
    if (words.length < 2) return;
    if (kept.length > 0 && VAGUE_SENTENCE.test(s) && !HAS_DATA.test(s)) {
      dropped.push(s);
      return;
    }
    kept.push(s);
  });
  return { text: kept.join(" "), dropped };
}

function wordSet(s: string): Set<string> {
  return new Set(s.toLowerCase().match(/[a-z0-9]+/g) ?? []);
}

function jaccard(a: Set<string>, b: Set<string>): number {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

/** Drop sentences that substantially restate an earlier one. */
export function dedupeSentences(text: string): { text: string; removed: number } {
  const sentences = splitSentences(text);
  const kept: { s: string; set: Set<string> }[] = [];
  let removed = 0;
  for (const s of sentences) {
    const set = wordSet(s);
    if (set.size === 0) continue;
    if (kept.some((k) => jaccard(k.set, set) >= 0.5)) {
      removed++;
      continue;
    }
    kept.push({ s, set });
  }
  return { text: kept.map((k) => k.s).join(" "), removed };
}

function capitalizeSentences(text: string): string {
  return text
    .replace(/(^|[.!?]\s+)([a-z])/g, (_, p: string, c: string) => p + c.toUpperCase())
    .replace(/\bi\b/g, "I");
}

function ensurePeriod(text: string): string {
  return /[.!?:]$/.test(text) ? text : text + ".";
}

export interface RuleBasedOutput {
  optimized: string;
  improvements: string[];
}

export function ruleBasedOptimize(original: string, task: TaskType, issues: PromptIssue[]): RuleBasedOutput {
  const spec = TASK_SPECS[task];
  const issueIds = new Set(issues.map((i) => i.id));
  const improvements: string[] = [];

  const { instruction, input } = splitInstructionAndInput(original);

  const stripped = stripFiller(instruction);
  const { text: deduped, removed } = dedupeSentences(stripped);
  const { text: focused, dropped } = dropVagueSentences(deduped);
  let core = ensurePeriod(capitalizeSentences(focused || deduped || stripped || instruction));
  core = core
    .replace(/\bwrite some code\b/i, "Write code")
    .replace(/\b(some )?(stuff|things)\b/gi, "[specify the data, e.g. a list of records]");

  if (stripped.length < instruction.length * 0.95) {
    improvements.push("Removed filler and politeness phrases that cost tokens but carry no instructions.");
  }
  if (removed > 0) {
    improvements.push(`Collapsed ${removed} restated sentence${removed > 1 ? "s" : ""} into a single clear instruction.`);
  }
  if (dropped.length > 0 && task !== "system") {
    improvements.push(
      `Replaced subjective statement${dropped.length > 1 ? "s" : ""} (${dropped
        .slice(0, 2)
        .map((d) => `“${d.length > 50 ? d.slice(0, 47) + "…" : d}”`)
        .join(", ")}) with measurable requirements.`,
    );
  }

  const sections: string[] = [];

  if (task === "system") {
    // System prompts read best as direct second-person rules.
    // Pick the most specific "You are …" sentence from the original.
    const identity = splitSentences(stripFiller(instruction))
      .filter((s) => /\byou are\b/i.test(s))
      .sort((a, b) => b.length - a.length)[0];
    sections.push(
      `# Identity\n${identity ? ensurePeriod(identity) : "You are a customer support assistant for [product name]."}`,
      `# Goal\nHelp users resolve questions about [product name] quickly and accurately.`,
      `# Rules\n${spec.requirements.map((r) => `- ${r}`).join("\n")}`,
      `# Response style\n${spec.format.map((f) => `- ${f}`).join("\n")}`,
    );
    improvements.push("Restructured into Identity / Goal / Rules / Response style sections the model can follow reliably.");
    improvements.push("Replaced vague directives (“be nice”, “don't be rude”) with concrete, testable behaviors.");
    if (issueIds.has("system-boundaries")) {
      improvements.push("Added scope boundaries, an “I don't know” policy, and escalation rules for edge cases.");
    }
  } else {
    sections.push(`# Role\nYou are ${spec.role}.`);
    if (issueIds.has("role")) improvements.push(`Assigned an expert role (${spec.role.split(" who ")[0]}) to anchor depth and vocabulary.`);

    sections.push(`# Task\n${core}`);

    if (issueIds.has("context")) {
      const hasAudience = spec.requirements.some((r) => r.startsWith("Audience"));
      sections.push(
        `# Context\n- Goal: [what you'll use the result for]${hasAudience ? "" : "\n- Audience: [who will read/use it]"}`,
      );
      improvements.push("Added a Context section with placeholders for goal and audience so the output can be tailored.");
    }

    sections.push(`# Requirements\n${spec.requirements.map((r) => `- ${r}`).join("\n")}`);
    if (issueIds.has("ambiguity") && dropped.length === 0) {
      improvements.push("Replaced subjective words (e.g. “good”, “fast”, “not too long”) with measurable requirements.");
    }
    if (issueIds.has("constraints")) improvements.push("Added explicit constraints (scope, length, edge cases) for consistent results.");
    if (issueIds.has("coding-language")) improvements.push("Asked for language/runtime and I/O types so the code is runnable as-is.");
    if (issueIds.has("summary-length")) improvements.push("Set a concrete summary length (3–5 bullets, ≤120 words).");
    if (issueIds.has("analysis-criteria")) improvements.push("Defined the metrics and decision the analysis should support.");
    if (issueIds.has("creative-direction")) improvements.push("Specified genre, tone, length, and audience for the story.");

    sections.push(`# Output format\n${spec.format.map((f) => `- ${f}`).join("\n")}`);
    if (issueIds.has("format")) improvements.push("Defined an explicit output format so responses are consistent and easy to parse.");
  }

  if (input) {
    sections.push(`# Input\n<input>\n${input}\n</input>`);
    improvements.push("Separated the source material into a delimited <input> block so it isn't confused with instructions.");
  }

  if (/\[[^\]]+\]/.test(sections.join("\n"))) {
    improvements.push("Left [bracketed placeholders] for details only you know — fill them in before sending.");
  }

  if (improvements.length === 0) {
    improvements.push("Prompt was already well-structured; normalized it into labeled sections for readability.");
  }

  return { optimized: sections.join("\n\n"), improvements };
}
