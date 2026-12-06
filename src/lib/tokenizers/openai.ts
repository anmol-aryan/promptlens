import { getEncoding, type Tiktoken } from "js-tiktoken";
import { charHeuristic } from "./estimator";

let encoder: Tiktoken | null = null;
let encoderFailed = false;

function getEncoder(): Tiktoken | null {
  if (encoder || encoderFailed) return encoder;
  try {
    // o200k_base is the tokenizer used by GPT-4o, GPT-4.1, o-series and GPT-5 models.
    encoder = getEncoding("o200k_base");
  } catch {
    encoderFailed = true;
  }
  return encoder;
}

export interface LocalCount {
  tokens: number;
  exact: boolean;
  method: string;
}

/** Exact OpenAI token count for raw text (message content only, excluding chat framing). */
export function countOpenAI(text: string): LocalCount {
  const enc = getEncoder();
  if (enc) {
    return { tokens: text ? enc.encode(text).length : 0, exact: true, method: "tiktoken o200k_base (local)" };
  }
  return { tokens: charHeuristic(text), exact: false, method: "character heuristic (tiktoken unavailable)" };
}
