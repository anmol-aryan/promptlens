import { formatUsd } from "@/lib/format";
import type { TokenAnalysis } from "@/lib/types";
import { SourceBadge } from "./SourceBadge";

const BAR_COLORS: Record<string, string> = {
  gemini: "bg-sky-500",
  openai: "bg-emerald-500",
  anthropic: "bg-orange-500",
};

export function TokenTable({ analysis }: { analysis: TokenAnalysis }) {
  const max = Math.max(1, ...analysis.counts.map((c) => c.tokens));
  const min = Math.min(...analysis.counts.map((c) => c.tokens));
  const { stats } = analysis;

  return (
    <section className="card space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Token breakdown</h2>
        <p className="text-xs text-slate-500">
          {stats.words} words · {stats.sentences} sentences · {stats.characters.toLocaleString()} chars
        </p>
      </div>

      <div className="space-y-3">
        {analysis.counts.map((c) => (
          <div key={c.provider}>
            <div className="mb-1 flex items-center justify-between gap-2 text-sm">
              <span className="font-medium">
                {c.providerLabel}
                {analysis.counts.length > 1 && c.tokens === min && (
                  <span className="ml-2 text-[11px] font-semibold text-emerald-600">fewest</span>
                )}
              </span>
              <span className="tabular-nums font-semibold">{c.tokens.toLocaleString()} tokens</span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className={`h-full rounded-full ${BAR_COLORS[c.provider]} transition-all duration-500`}
                style={{ width: `${(c.tokens / max) * 100}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs text-slate-500 uppercase dark:border-slate-800">
            <tr>
              <th className="py-2 pr-3 font-semibold">Provider / model</th>
              <th className="py-2 pr-3 text-right font-semibold">Tokens</th>
              <th className="py-2 pr-3 font-semibold">Source</th>
              <th className="py-2 pr-3 text-right font-semibold">$ / 1M in</th>
              <th className="py-2 pr-3 text-right font-semibold">$ / 1K in</th>
              <th className="py-2 pr-3 text-right font-semibold">This prompt</th>
              <th className="py-2 text-right font-semibold">× 1,000 calls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {analysis.counts.map((c) => (
              <tr key={c.provider} className="align-top">
                <td className="py-2.5 pr-3">
                  <div className="font-medium">{c.providerLabel}</div>
                  <div className="font-mono text-xs text-slate-500">{c.model}</div>
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums font-semibold">{c.tokens.toLocaleString()}</td>
                <td className="py-2.5 pr-3">
                  <SourceBadge source={c.source} />
                  <div className="mt-1 max-w-[220px] text-[11px] text-slate-500">{c.method}</div>
                  {c.warning && <div className="mt-1 max-w-[260px] text-[11px] text-amber-600">⚠ {c.warning}</div>}
                </td>
                <td className="py-2.5 pr-3 text-right tabular-nums">${c.pricePerMillionInput.toFixed(2)}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{formatUsd(c.pricePerMillionInput / 1000)}</td>
                <td className="py-2.5 pr-3 text-right tabular-nums">{formatUsd(c.costUsd)}</td>
                <td className="py-2.5 text-right tabular-nums">{formatUsd(c.costPer1kCallsUsd)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-[11px] text-slate-500">
          Input-token prices are configurable constants in <code>src/lib/config.ts</code>. Output tokens are not included.
        </p>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-semibold">Verbosity &amp; redundancy</h3>
          <RedundancyMeter score={analysis.redundancyScore} />
        </div>
        <ul className="space-y-1.5 text-sm">
          {analysis.verbosity.map((n, i) => (
            <li key={i} className="flex gap-2">
              <span aria-hidden>{n.kind === "info" ? "✅" : n.kind === "filler" ? "💬" : n.kind === "repetition" ? "🔁" : "📏"}</span>
              <span className="text-slate-700 dark:text-slate-300">{n.message}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function RedundancyMeter({ score }: { score: number }) {
  const tone = score >= 40 ? "text-rose-600" : score >= 15 ? "text-amber-600" : "text-emerald-600";
  const label = score >= 40 ? "High" : score >= 15 ? "Moderate" : "Low";
  return (
    <span className={`text-xs font-semibold ${tone}`} title="Share of words that are filler or repetition (scaled 0–100)">
      Redundancy: {label} ({score}/100)
    </span>
  );
}
