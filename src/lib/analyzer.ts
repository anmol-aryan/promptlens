import type { PromptIssue, TaskType, TextStats, VerbosityNote } from "./types";

/** Phrases that add tokens without adding instruction value. Ordered longest-first for stripping. */
export const FILLER_PHRASES: string[] = [
  "thanks so much in advance, i really appreciate it",
  "thank you so much in advance",
  "thanks so much in advance",
  "i really appreciate it",
  "i would really appreciate it if you could",
  "i would like you to please",
  "i was wondering if you could maybe",
  "i was wondering if you could",
  "i would like you to",
  "could you please",
  "can you please",
  "would you please",
  "if you don't mind",
  "if possible",
  "i need you to",
  "help me out with something",
  "make sure that",
  "please make it good",
  "thanks in advance",
  "thank you",
  "thanks",
  "hey,",
  "hi,",
  "hello,",
  "so,",
  "basically",
  "actually",
  "literally",
  "kind of",
  "sort of",
  "just",
  "really really",
  "very very",
  "please",
  "maybe",
];

const VAGUE_TERMS = [
  "stuff",
  "things",
  "something",
  "somehow",
  "good",
  "nice",
  "better",
  "fast",
  "some",
  "etc",
  "whatever",
  "a bit",
  "not too long",
  "not too short",
  "what's going on",
  "properly",
  "appropriate",
];

const FORMAT_HINTS =
  /\b(format|json|yaml|xml|csv|markdown|table|bullet|bulleted|numbered|list|headings?|sections?|paragraphs?|code block|schema|template|outline|step[- ]by[- ]step|return (only|just)|respond (with|in)|output)\b/i;
const CONSTRAINT_HINTS =
  /\b(\d+\s*(words?|sentences?|bullets?|lines?|paragraphs?|items?|characters?|tokens?|points?)|must|should|never|always|don't|do not|avoid|only|at most|at least|no more than|under|limit|exactly|constraints?|requirements?|O\([^)]+\))\b/i;
const ROLE_HINTS = /\b(you are|act as|as an? |your role|you're an?|persona|expert)\b/i;
const AUDIENCE_HINTS = /\b(audience|for (a|an|the) [a-z]+ (reader|user|team|manager|beginner|expert|executive|customer)s?|beginners?|executives?|non-technical|stakeholders?|readers?)\b/i;
const CONTEXT_HINTS = /\b(context|background|because|so that|in order to|goal|purpose|the reason|we are|our (team|company|app|product))\b/i;
const LANGUAGE_HINTS =
  /\b(python|javascript|typescript|java|c\+\+|c#|golang|go|rust|ruby|php|kotlin|swift|sql|bash|scala|haskell|elixir|r)\b/i;

export function splitSentences(text: string): string[] {
  return text
    .replace(/\n+/g, " \n ")
    .split(/(?<=[.!?])\s+|\n/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

export function computeStats(text: string): TextStats {
  const words = text.trim() ? text.trim().split(/\s+/).length : 0;
  const sentences = splitSentences(text).length;
  return {
    characters: text.length,
    words,
    sentences,
    lines: text ? text.split("\n").length : 0,
    avgWordsPerSentence: sentences ? Math.round((words / sentences) * 10) / 10 : 0,
  };
}

function escapeRegex(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function findFillers(text: string): { phrase: string; count: number }[] {
  const lower = text.toLowerCase();
  const found: { phrase: string; count: number }[] = [];
  let scratch = lower;
  for (const phrase of FILLER_PHRASES) {
    const re = new RegExp(`(^|[^a-z])${escapeRegex(phrase)}(?=[^a-z]|$)`, "g");
    const matches = scratch.match(re);
    if (matches?.length) {
      found.push({ phrase, count: matches.length });
      scratch = scratch.replace(re, "$1 ");
    }
  }
  return found;
}

/** Repeated 3-word phrases (signals redundant restatements). */
export function findRepeatedPhrases(text: string): { phrase: string; count: number }[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  const stop = new Set(["the", "a", "an", "and", "of", "to", "in", "it", "is", "that", "for", "on", "be", "with", "i", "you"]);
  const counts = new Map<string, number>();
  for (let i = 0; i + 2 < words.length; i++) {
    const tri = words.slice(i, i + 3);
    if (tri.filter((w) => stop.has(w)).length >= 2) continue;
    const key = tri.join(" ");
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, c]) => c > 1)
    .map(([phrase, count]) => ({ phrase, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);
}

/** Content words repeated unusually often (e.g. "summarize … summary … summarizes"). */
export function findOverusedWords(text: string): { word: string; count: number }[] {
  const words = text.toLowerCase().match(/[a-z]{4,}/g) ?? [];
  const stop = new Set(["that", "this", "with", "from", "have", "your", "about", "what", "will", "would", "should", "could", "them", "they", "their", "there", "which", "when", "into", "also", "make", "sure", "like"]);
  const stems = new Map<string, { count: number; word: string }>();
  for (const w of words) {
    if (stop.has(w)) continue;
    const stem = w.slice(0, 6);
    const cur = stems.get(stem);
    stems.set(stem, { count: (cur?.count ?? 0) + 1, word: cur?.word ?? w });
  }
  const threshold = Math.max(3, Math.ceil(words.length / 25));
  return [...stems.values()]
    .filter((s) => s.count >= threshold)
    .map((s) => ({ word: s.word, count: s.count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 4);
}

export function analyzeVerbosity(text: string): { notes: VerbosityNote[]; score: number } {
  const notes: VerbosityNote[] = [];
  if (!text.trim()) return { notes, score: 0 };
  const stats = computeStats(text);

  const fillers = findFillers(text);
  const fillerCount = fillers.reduce((n, f) => n + f.count, 0);
  if (fillerCount > 0) {
    notes.push({
      kind: "filler",
      message: `${fillerCount} filler/politeness phrase${fillerCount > 1 ? "s" : ""} add tokens without guidance: ${fillers
        .slice(0, 6)
        .map((f) => `“${f.phrase}”`)
        .join(", ")}.`,
    });
  }

  const repeats = findRepeatedPhrases(text);
  if (repeats.length) {
    notes.push({
      kind: "repetition",
      message: `Repeated phrasing: ${repeats.map((r) => `“${r.phrase}” ×${r.count}`).join(", ")}.`,
    });
  }

  const overused = findOverusedWords(text);
  if (overused.length) {
    notes.push({
      kind: "repetition",
      message: `Overused words: ${overused.map((o) => `“${o.word}” ×${o.count}`).join(", ")} — say it once, precisely.`,
    });
  }

  if (stats.avgWordsPerSentence > 30) {
    notes.push({
      kind: "length",
      message: `Long sentences (avg ${stats.avgWordsPerSentence} words). Break instructions into short lines or bullets.`,
    });
  }

  const extraWs = (text.match(/[ \t]{2,}|\n{3,}/g) ?? []).length;
  if (extraWs > 2) {
    notes.push({ kind: "whitespace", message: `${extraWs} runs of extra whitespace — these consume tokens too.` });
  }

  const fillerWords = fillers.reduce((n, f) => n + f.count * f.phrase.split(/\s+/).length, 0);
  const repeatWords = repeats.reduce((n, r) => n + (r.count - 1) * 3, 0) + overused.reduce((n, o) => n + (o.count - 2), 0);
  const score = Math.min(100, Math.round(((fillerWords + repeatWords) / Math.max(1, stats.words)) * 120));

  if (notes.length === 0) {
    notes.push({ kind: "info", message: "No obvious filler or repetition detected — the prompt is lean." });
  }
  return { notes, score };
}

/** Detect common prompt-engineering weaknesses. */
export function detectIssues(text: string, task: TaskType): PromptIssue[] {
  const issues: PromptIssue[] = [];
  const lower = text.toLowerCase();
  const stats = computeStats(text);
  if (!text.trim()) return issues;

  const vague = VAGUE_TERMS.filter((t) => new RegExp(`\\b${escapeRegex(t)}\\b`, "i").test(lower));
  if (vague.length >= 2 || (vague.length === 1 && stats.words < 25)) {
    issues.push({
      id: "ambiguity",
      title: "Ambiguous wording",
      detail: `Vague terms (${vague.slice(0, 5).map((v) => `“${v}”`).join(", ")}) leave the model guessing about what “done” looks like.`,
      severity: "high",
    });
  }

  if (!FORMAT_HINTS.test(text)) {
    issues.push({
      id: "format",
      title: "No output format specified",
      detail: "The prompt doesn't say how the answer should be structured (e.g. bullets, JSON, sections, code block).",
      severity: "high",
    });
  }

  if (!CONSTRAINT_HINTS.test(text)) {
    issues.push({
      id: "constraints",
      title: "Missing constraints",
      detail: "No length, scope, or must/avoid rules — outputs will vary widely between runs and models.",
      severity: "medium",
    });
  }

  const fillers = findFillers(text);
  const fillerCount = fillers.reduce((n, f) => n + f.count, 0);
  if (fillerCount >= 2 || findRepeatedPhrases(text).length > 0 || findOverusedWords(text).length > 0) {
    issues.push({
      id: "fluff",
      title: "Fluff or repetition",
      detail: "Politeness filler and restated instructions cost tokens and dilute the actual request.",
      severity: fillerCount >= 4 ? "medium" : "low",
    });
  }

  if (!ROLE_HINTS.test(text) && task !== "general") {
    issues.push({
      id: "role",
      title: "No role or expertise defined",
      detail: "Telling the model what expert to act as anchors vocabulary, depth, and quality bar.",
      severity: "low",
    });
  }

  if (!CONTEXT_HINTS.test(text) && !AUDIENCE_HINTS.test(text) && stats.words < 60) {
    issues.push({
      id: "context",
      title: "Missing context or audience",
      detail: "There's no goal, background, or intended audience, so the model can't tailor depth or tone.",
      severity: "medium",
    });
  }

  // Task-specific checks
  if (task === "coding" && !LANGUAGE_HINTS.test(text)) {
    issues.push({
      id: "coding-language",
      title: "No programming language/environment",
      detail: "Specify language, version, and input/output types so the code is runnable as-is.",
      severity: "high",
    });
  }
  if (task === "summarization" && !/\b\d+\s*(words?|sentences?|bullets?|points?)\b/i.test(text)) {
    issues.push({
      id: "summary-length",
      title: "Summary length undefined",
      detail: "“Not too long, not too short” is subjective — give a concrete word or bullet count.",
      severity: "medium",
    });
  }
  if (task === "analysis" && !/\b(criteria|metric|compare|trend|growth|benchmark|kpi|why|cause)\b/i.test(text)) {
    issues.push({
      id: "analysis-criteria",
      title: "No evaluation criteria",
      detail: "Say what to measure (growth %, trend, anomalies, causes) and what decision the analysis supports.",
      severity: "medium",
    });
  }
  if (task === "creative" && !/\b(tone|style|genre|audience|words?|length|voice|mood|setting|theme)\b/i.test(text)) {
    issues.push({
      id: "creative-direction",
      title: "No creative direction",
      detail: "Genre, tone, length, audience, and point of view are all unspecified.",
      severity: "medium",
    });
  }
  if (task === "system" && !/\b(if|when|never|escalate|refuse|out of scope|don't know|unsure)\b/i.test(text)) {
    issues.push({
      id: "system-boundaries",
      title: "No boundaries or edge-case handling",
      detail: "System prompts should define scope, what to do when unsure, and what to refuse or escalate.",
      severity: "high",
    });
  }

  return issues;
}
