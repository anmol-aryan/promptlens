"use client";

import type { Provider, StatusResponse } from "@/lib/types";

const NAMES: Record<Provider, string> = { gemini: "Gemini", openai: "OpenAI", anthropic: "Claude" };

export function StatusBar({ status, error }: { status: StatusResponse | null; error: string | null }) {
  if (error) {
    return <p className="text-xs text-rose-600 dark:text-rose-400">Could not read API key status: {error}</p>;
  }
  if (!status) return <p className="text-xs text-slate-500">Checking API keys…</p>;

  const anyKey = Object.values(status.keys).some(Boolean);
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs">
      {(Object.keys(NAMES) as Provider[]).map((p) => (
        <span
          key={p}
          title={status.keys[p] ? `Key configured · model ${status.models[p]}` : "No key — offline fallback in use"}
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium ${
            status.keys[p]
              ? "border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
              : "border-slate-300 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400"
          }`}
        >
          <span className={`h-1.5 w-1.5 rounded-full ${status.keys[p] ? "bg-emerald-500" : "bg-slate-400"}`} />
          {NAMES[p]} {status.keys[p] ? "key set" : "no key"}
        </span>
      ))}
      {!anyKey && (
        <span className="rounded-full bg-amber-100 px-2.5 py-1 font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
          Demo mode — estimates + rule-based optimizer
        </span>
      )}
    </div>
  );
}
