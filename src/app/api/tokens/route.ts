import { NextResponse } from "next/server";
import { analyzeVerbosity, computeStats } from "@/lib/analyzer";
import { describeError } from "@/lib/errors";
import { countTokens } from "@/lib/tokenizers";
import type { ApiError, TokenAnalysis } from "@/lib/types";
import { validateBody } from "@/lib/validate";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json<ApiError>({ error: "Invalid JSON body." }, { status: 400 });
  }
  const v = validateBody(body);
  if (!v.ok) return NextResponse.json<ApiError>({ error: v.error, hint: v.hint }, { status: 400 });

  try {
    const { prompt, providers } = v.value;
    const counts = await countTokens(prompt, providers);
    const { notes, score } = analyzeVerbosity(prompt);
    return NextResponse.json<TokenAnalysis>({
      counts,
      stats: computeStats(prompt),
      verbosity: notes,
      redundancyScore: score,
    });
  } catch (err) {
    // countTokens degrades internally, so reaching here means something truly unexpected.
    console.error("[/api/tokens]", err);
    return NextResponse.json<ApiError>(
      { error: "Token analysis failed unexpectedly.", hint: describeError(err) },
      { status: 500 },
    );
  }
}
