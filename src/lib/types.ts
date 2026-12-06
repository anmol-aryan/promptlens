export type Provider = "gemini" | "openai" | "anthropic";
export type ModelChoice = Provider | "all";

export type TaskType =
  | "general"
  | "coding"
  | "summarization"
  | "analysis"
  | "creative"
  | "system";

/** How a token count was obtained. */
export type CountSource = "exact-api" | "exact-local" | "estimate";

export interface TokenCount {
  provider: Provider;
  providerLabel: string;
  model: string;
  tokens: number;
  source: CountSource;
  /** Human-readable explanation of the method used (e.g. "tiktoken o200k_base"). */
  method: string;
  /** Set when an exact method was attempted but failed and we fell back. */
  warning?: string;
  pricePerMillionInput: number;
  costUsd: number;
  costPer1kCallsUsd: number;
}

export interface TextStats {
  characters: number;
  words: number;
  sentences: number;
  lines: number;
  avgWordsPerSentence: number;
}

export interface VerbosityNote {
  kind: "filler" | "repetition" | "length" | "whitespace" | "info";
  message: string;
}

export interface TokenAnalysis {
  counts: TokenCount[];
  stats: TextStats;
  verbosity: VerbosityNote[];
  /** 0–100, higher = more redundant/fluffy. */
  redundancyScore: number;
}

export type IssueSeverity = "high" | "medium" | "low";

export interface PromptIssue {
  id: string;
  title: string;
  detail: string;
  severity: IssueSeverity;
}

export interface OptimizationResult {
  original: string;
  optimized: string;
  improvements: string[];
  issues: PromptIssue[];
  /** "anthropic" | "openai" | "gemini" | "rule-based" */
  engine: Provider | "rule-based";
  engineModel: string;
  /** Explains why a fallback happened, if it did. */
  notice?: string;
  before: TokenCount[];
  after: TokenCount[];
}

export interface ApiError {
  error: string;
  hint?: string;
}

export interface StatusResponse {
  keys: Record<Provider, boolean>;
  models: Record<Provider, string>;
  optimizerOrder: Provider[];
}
