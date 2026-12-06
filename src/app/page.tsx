"use client";

import { useEffect, useRef, useState } from "react";
import { ErrorBanner } from "@/components/ErrorBanner";
import { OptimizationPanel } from "@/components/OptimizationPanel";
import { PromptForm } from "@/components/PromptForm";
import { StatusBar } from "@/components/StatusBar";
import { TokenTable } from "@/components/TokenTable";
import { ClientError, fetchJson } from "@/lib/apiClient";
import type { ModelChoice, OptimizationResult, StatusResponse, TaskType, TokenAnalysis } from "@/lib/types";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [model, setModel] = useState<ModelChoice>("all");
  const [task, setTask] = useState<TaskType>("general");
  const [busy, setBusy] = useState<"analyze" | "optimize" | null>(null);
  const [analysis, setAnalysis] = useState<TokenAnalysis | null>(null);
  const [optimization, setOptimization] = useState<OptimizationResult | null>(null);
  const [error, setError] = useState<{ error: string; hint?: string } | null>(null);
  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetchJson<StatusResponse>("/api/status")
      .then(setStatus)
      .catch((e: unknown) => setStatusError(e instanceof Error ? e.message : "unknown error"));
  }, []);

  function handleError(e: unknown) {
    if (e instanceof ClientError) setError({ error: e.message, hint: e.hint });
    else setError({ error: e instanceof Error ? e.message : "Something went wrong." });
  }

  async function analyze(text = prompt) {
    setBusy("analyze");
    setError(null);
    try {
      const data = await fetchJson<TokenAnalysis>("/api/tokens", { prompt: text, model, task });
      setAnalysis(data);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(null);
    }
  }

  async function optimize() {
    setBusy("optimize");
    setError(null);
    try {
      const [tokens, opt] = await Promise.all([
        fetchJson<TokenAnalysis>("/api/tokens", { prompt, model, task }),
        fetchJson<OptimizationResult>("/api/optimize", { prompt, model, task }),
      ]);
      setAnalysis(tokens);
      setOptimization(opt);
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (e) {
      handleError(e);
    } finally {
      setBusy(null);
    }
  }

  function retest(newPrompt: string) {
    setPrompt(newPrompt);
    setOptimization(null);
    topRef.current?.scrollIntoView({ behavior: "smooth" });
    void analyze(newPrompt);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12" ref={topRef}>
      <header className="mb-6 space-y-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-lg font-bold text-white shadow">
            ◎
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">PromptLens</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">Multi-LLM Token Analyzer &amp; Prompt Optimizer</p>
          </div>
        </div>
        <StatusBar status={status} error={statusError} />
      </header>

      <div className="space-y-6">
        <PromptForm
          prompt={prompt}
          model={model}
          task={task}
          busy={busy}
          onPromptChange={setPrompt}
          onModelChange={setModel}
          onTaskChange={setTask}
          onAnalyze={() => analyze()}
          onOptimize={optimize}
          onClear={() => {
            setPrompt("");
            setAnalysis(null);
            setOptimization(null);
            setError(null);
          }}
        />

        {error && <ErrorBanner error={error.error} hint={error.hint} onDismiss={() => setError(null)} />}

        <div ref={resultsRef} className="scroll-mt-6 space-y-6">
          {analysis && <TokenTable analysis={analysis} />}
          {optimization && <OptimizationPanel result={optimization} onRetest={retest} />}
        </div>

        {!analysis && !optimization && !error && (
          <p className="text-center text-sm text-slate-500">
            Pick a sample above or paste your own prompt, then click <strong>Analyze Tokens</strong> or{" "}
            <strong>Optimize Prompt</strong>.
          </p>
        )}
      </div>

      <footer className="mt-12 text-center text-xs text-slate-500">
        Token counts labeled <em>Estimated</em> are offline approximations. Add API keys in <code>.env.local</code> for exact
        Gemini and Claude counts and AI-powered rewrites.
      </footer>
    </main>
  );
}
