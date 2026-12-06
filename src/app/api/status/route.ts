import { NextResponse } from "next/server";
import { getModel, hasKey, optimizerOrder } from "@/lib/config";
import type { StatusResponse } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Reports which providers have keys configured (never the keys themselves). */
export async function GET() {
  return NextResponse.json<StatusResponse>({
    keys: { gemini: hasKey("gemini"), openai: hasKey("openai"), anthropic: hasKey("anthropic") },
    models: { gemini: getModel("gemini"), openai: getModel("openai"), anthropic: getModel("anthropic") },
    optimizerOrder: optimizerOrder(),
  });
}
