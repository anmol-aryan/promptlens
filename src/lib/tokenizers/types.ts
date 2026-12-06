import type { CountSource } from "../types";

export interface ProviderCount {
  tokens: number;
  source: CountSource;
  method: string;
  model: string;
  warning?: string;
}
