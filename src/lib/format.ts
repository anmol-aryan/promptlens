import type { CountSource } from "./types";

export function formatUsd(n: number): string {
  if (n === 0) return "$0";
  if (n < 0.000001) return `$${n.toExponential(2)}`;
  if (n < 0.0001) return `$${n.toFixed(7)}`;
  if (n < 0.01) return `$${n.toFixed(6)}`;
  if (n < 1) return `$${n.toFixed(4)}`;
  return `$${n.toFixed(2)}`;
}

export function formatPct(n: number): string {
  const sign = n > 0 ? "+" : "";
  return `${sign}${n.toFixed(1)}%`;
}

export const SOURCE_META: Record<CountSource, { label: string; className: string; title: string }> = {
  "exact-api": {
    label: "Exact · API",
    className: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
    title: "Counted by the provider's official token-counting API",
  },
  "exact-local": {
    label: "Exact · Local",
    className: "bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300",
    title: "Counted by the provider's official tokenizer running locally",
  },
  estimate: {
    label: "Estimated",
    className: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
    title: "Offline estimate — add an API key for an exact count",
  },
};
