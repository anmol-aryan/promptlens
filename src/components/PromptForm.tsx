"use client";

import { SAMPLE_PROMPTS, TASK_OPTIONS } from "@/lib/samples";
import type { ModelChoice, TaskType } from "@/lib/types";

const MODEL_OPTIONS: { value: ModelChoice; label: string }[] = [
  { value: "all", label: "Compare All" },
  { value: "gemini", label: "Gemini" },
  { value: "openai", label: "ChatGPT" },
  { value: "anthropic", label: "Claude" },
];

interface Props {
  prompt: string;
  model: ModelChoice;
  task: TaskType;
  busy: "analyze" | "optimize" | null;
  onPromptChange: (v: string) => void;
  onModelChange: (v: ModelChoice) => void;
  onTaskChange: (v: TaskType) => void;
  onAnalyze: () => void;
  onOptimize: () => void;
  onClear: () => void;
}

export function PromptForm(p: Props) {
  const chars = p.prompt.length;
  const disabled = p.busy !== null || !p.prompt.trim();

  return (
    <section className="card space-y-4">
      <div>
        <span className="label">Try a sample</span>
        <div className="flex flex-wrap gap-2">
          {SAMPLE_PROMPTS.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => {
                p.onPromptChange(s.prompt);
                p.onTaskChange(s.task);
              }}
              className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-300 dark:hover:bg-indigo-900"
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label htmlFor="prompt" className="label">
          Your prompt
        </label>
        <textarea
          id="prompt"
          value={p.prompt}
          onChange={(e) => p.onPromptChange(e.target.value)}
          onKeyDown={(e) => {
            if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && !disabled) p.onAnalyze();
          }}
          rows={10}
          placeholder="Paste or type a prompt to analyze… (Ctrl/⌘ + Enter to analyze)"
          className="input min-h-[220px] resize-y font-mono leading-relaxed"
        />
        <div className="mt-1 text-right text-xs text-slate-500">{chars.toLocaleString()} characters</div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <span className="label">Target model</span>
          <div role="radiogroup" className="grid grid-cols-4 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {MODEL_OPTIONS.map((m) => (
              <button
                key={m.value}
                type="button"
                role="radio"
                aria-checked={p.model === m.value}
                onClick={() => p.onModelChange(m.value)}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition ${
                  p.model === m.value
                    ? "bg-white text-indigo-700 shadow-sm dark:bg-slate-950 dark:text-indigo-300"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="task" className="label">
            Task / goal context (optional)
          </label>
          <select
            id="task"
            value={p.task}
            onChange={(e) => p.onTaskChange(e.target.value as TaskType)}
            className="input"
          >
            {TASK_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={p.onAnalyze} disabled={disabled}>
          {p.busy === "analyze" ? <Spinner /> : null}
          Analyze Tokens
        </button>
        <button type="button" className="btn-primary bg-violet-600 hover:bg-violet-500" onClick={p.onOptimize} disabled={disabled}>
          {p.busy === "optimize" ? <Spinner /> : null}
          Optimize Prompt
        </button>
        <button type="button" className="btn-secondary ml-auto" onClick={p.onClear} disabled={p.busy !== null || !p.prompt}>
          Clear
        </button>
      </div>
    </section>
  );
}

export function Spinner() {
  return <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" aria-hidden />;
}
