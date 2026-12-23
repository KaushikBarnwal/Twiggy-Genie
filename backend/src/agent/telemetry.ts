// Estimated USD per 1M tokens (approximate public rates for transparent eval reporting)
const MODEL_RATES_USD_PER_1M: Record<string, { input: number; output: number }> = {
  "gemini-3.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-2.5-flash": { input: 0.3, output: 2.5 },
  "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-2.5-pro": { input: 1.25, output: 10.0 },
  "gemini-2.0-flash": { input: 0.1, output: 0.4 },
};

export function estimateCostUsd(
  model: string,
  tokensIn: number,
  tokensOut: number
): number {
  const rate =
    MODEL_RATES_USD_PER_1M[model] ??
    MODEL_RATES_USD_PER_1M["gemini-2.5-flash"]!;
  const cost =
    (Math.max(0, tokensIn) / 1_000_000) * rate.input +
    (Math.max(0, tokensOut) / 1_000_000) * rate.output;
  return Math.round(cost * 1_000_000) / 1_000_000;
}

export interface ToolTelemetryEntry {
  name: string;
  latency_ms: number;
  ok: boolean;
  error_code: string | null;
}

export interface TurnMetrics {
  ttft_ms: number | null;
  total_latency_ms: number;
  tool_calls: ToolTelemetryEntry[];
  total_tool_calls: number;
  tokens_in: number;
  tokens_out: number;
  estimated_cost_usd: number;
}
