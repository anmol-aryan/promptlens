"use client";

import { useState } from "react";
import { formatPct, formatUsd } from "@/lib/format";
import type { OptimizationResult, IssueSeverity } from "@/lib/types";
import { SourceBadge } from "./SourceBadge";

const SEVERITY: Record<IssueSeverity, string> = {
  high: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
  medium: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  low: "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300",
};

const ENGINE_LABEL: Record<OptimizationResult["engine"], string> = {
  anthropic: "Claude",
  openai: "OpenAI",
  gemini: "Gemini",
  "rule-based": "Rule-based (offline)",
};

interface Props {
  result: OptimizationResult;
  onRetest: (prompt: string) => void;
}

export function OptimizationPanel({ result, onRetest }: Props) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(result.optimized);
    } catch {
      // Fallback for non-secure contexts (e.g. http on a LAN IP).
      const ta = document.createElement("textarea");
      ta.value = result.optimized;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <section className="card space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Optimized prompt</h2>
        <span className="rounded-full bg-violet-100 px-2.5 py-1 text-xs font-semibold text-violet-800 dark:bg-violet-900/40 dark:text-violet-300">
          Engine: {ENGINE_LABEL[result.engine]} · <span className="font-mono">{result.engineModel}</span>
        </span>
      </div>

      {result.notice && (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
          {result.notice}
        </div>
      )}

      {result.issues.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Weaknesses found in the original</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {result.issues.map((i) => (
              <li key={i.id} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-800">
                <div className="mb-1 flex items-center gap-2">
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${SEVERITY[i.severity]}`}>{i.severity}</span>
                  <span className="font-medium">{i.title}</span>
                </div>
                <p className="text-slate-600 dark:text-slate-400">{i.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold">Improved prompt</h3>
          <div className="flex gap-2">
            <button type="button" className="btn-secondary py-1.5 text-xs" onClick={copy}>
              {copied ? "✓ Copied" : "Copy"}
            </button>
            <button type="button" className="btn-primary py-1.5 text-xs" onClick={() => onRetest(result.optimized)}>
              Use This Prompt to Re-test
            </button>
          </div>
        </div>
        <pre className="max-h-[480px] overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap dark:border-slate-800 dark:bg-slate-950">
          {result.optimized}
        </pre>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Before vs. after</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          {result.before.map((b) => {
            const a = result.after.find((x) => x.provider === b.provider);
            if (!a) return null;
            const delta = a.tokens - b.tokens;
            const pct = b.tokens ? (delta / b.tokens) * 100 : 0;
            const reduced = delta < 0;
            return (
              <div key={b.provider} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-sm font-medium">{b.providerLabel}</span>
                  <SourceBadge source={a.source} />
                </div>
                <div className="flex items-baseline gap-2 tabular-nums">
                  <span className="text-slate-500 line-through decoration-slate-400">{b.tokens}</span>
                  <span aria-hidden>→</span>
                  <span className="text-xl font-bold">{a.tokens}</span>
                </div>
                <div className={`mt-1 text-xs font-semibold ${reduced ? "text-emerald-600" : delta === 0 ? "text-slate-500" : "text-sky-600"}`}>
                  {reduced
                    ? `${formatPct(pct)} tokens (reduction)`
                    : delta === 0
                      ? "No change"
                      : `${formatPct(pct)} tokens (structured expansion)`}
                </div>
                <div className="mt-1 text-[11px] text-slate-500">
                  {formatUsd(b.costPer1kCallsUsd)} → {formatUsd(a.costPer1kCallsUsd)} per 1K calls
                </div>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-slate-500">
          A longer optimized prompt is expected when the original lacked context, constraints, or format — those tokens buy
          more predictable, shorter answers.
        </p>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold">Key improvements made</h3>
        <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
          {result.improvements.map((imp, i) => (
            <li key={i}>{imp}</li>
          ))}
        </ul>
      </div>
    </section>
  );
}
