/** Wrap a promise with a timeout so slow upstream APIs never hang a route. */
export async function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)), ms);
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Turn any thrown value from an SDK into a short, user-safe message (never leaks keys). */
export function describeError(err: unknown): string {
  const anyErr = err as { status?: number; message?: string; code?: string; cause?: { code?: string } };
  let status = typeof anyErr?.status === "number" ? anyErr.status : undefined;
  const code = anyErr?.code ?? anyErr?.cause?.code;
  let msg = typeof anyErr?.message === "string" ? anyErr.message : String(err);
  // Some SDKs (e.g. @google/genai) put the raw JSON error body in the message.
  const jsonStart = msg.indexOf("{");
  if (jsonStart >= 0) {
    try {
      const parsed = JSON.parse(msg.slice(jsonStart)) as { error?: { message?: string; code?: number } };
      if (parsed.error?.message) msg = parsed.error.message;
      if (!status && typeof parsed.error?.code === "number") status = parsed.error.code;
    } catch {
      // not JSON — keep the original message
    }
  }
  msg = msg.replace(/(sk-[A-Za-z0-9_\-]{6})[A-Za-z0-9_\-]+/g, "$1…").replace(/AIza[0-9A-Za-z_\-]+/g, "AIza…");
  if (msg.length > 240) msg = msg.slice(0, 240) + "…";

  if (status === 400 && /api key/i.test(msg)) return `Invalid API key — ${msg}`;
  if (status === 401 || status === 403) return `Authentication failed (HTTP ${status}) — check the API key. ${msg}`;
  if (status === 404) return `Model or endpoint not found (HTTP 404) — check the model name override. ${msg}`;
  if (status === 429) return `Rate limited or out of quota (HTTP 429). ${msg}`;
  if (status && status >= 500) return `Provider server error (HTTP ${status}). ${msg}`;
  if (code && /ENOTFOUND|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EAI_AGAIN/.test(code)) {
    return `Network error (${code}) — are you offline or behind a proxy?`;
  }
  return msg;
}
