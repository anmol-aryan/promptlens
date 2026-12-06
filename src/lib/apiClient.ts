import type { ApiError } from "./types";

export class ClientError extends Error {
  constructor(message: string, public hint?: string) {
    super(message);
  }
}

/** POST/GET JSON with friendly errors for network failures and non-JSON responses. */
export async function fetchJson<T>(url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? undefined : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ClientError("Could not reach the PromptLens server.", "Is `npm run dev` still running?");
  }
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    throw new ClientError(`Server returned an unexpected response (HTTP ${res.status}).`, "Check the terminal running the dev server for details.");
  }
  if (!res.ok) {
    const err = data as Partial<ApiError>;
    throw new ClientError(err.error ?? `Request failed (HTTP ${res.status}).`, err.hint);
  }
  return data as T;
}
