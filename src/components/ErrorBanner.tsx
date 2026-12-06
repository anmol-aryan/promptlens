export function ErrorBanner({ error, hint, onDismiss }: { error: string; hint?: string; onDismiss: () => void }) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-200">
      <span aria-hidden>⚠️</span>
      <div className="flex-1">
        <p className="font-semibold">{error}</p>
        {hint && <p className="mt-0.5 opacity-80">{hint}</p>}
      </div>
      <button type="button" onClick={onDismiss} className="text-rose-700 hover:underline dark:text-rose-300">
        Dismiss
      </button>
    </div>
  );
}
