import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { stepCountIs, streamText, type ModelMessage } from "ai";
import { getEnv } from "../config/env.js";
import type { PublicUser } from "../services/auth.service.js";
import { AppError } from "../utils/errors.js";
import { connectUserMcpTools } from "./mcp-client.js";
import { buildGenieSystemPrompt } from "./prompt.js";
import { estimateCostUsd, type TurnMetrics } from "./telemetry.js";

export interface GenieChatMessage {
  role: "user" | "assistant";
  content: string;
}

export type GenieStreamEvent =
  | { type: "text-delta"; text: string }
  | {
      type: "tool-call";
      toolCallId: string;
      name: string;
      input: unknown;
    }
  | {
      type: "tool-result";
      toolCallId: string;
      name: string;
      ok: boolean;
      latency_ms: number | null;
      error_code: string | null;
      output: unknown;
    }
  | {
      type: "done";
      text: string;
      metrics: TurnMetrics;
    }
  | {
      type: "error";
      message: string;
    };

export interface RunGenieParams {
  user: PublicUser;
  bearerToken: string;
  messages: GenieChatMessage[];
  mcpUrl?: string;
  model?: string;
  onEvent?: (event: GenieStreamEvent) => void;
  abortSignal?: AbortSignal;
}

export async function runGenieTurn(params: RunGenieParams): Promise<{
  text: string;
  metrics: TurnMetrics;
}> {
  const env = getEnv();
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey || apiKey === "your-gemini-api-key") {
    throw new AppError(
      "VALIDATION_ERROR",
      "GOOGLE_GENERATIVE_AI_API_KEY is not configured in backend/.env.",
      500
    );
  }

  const modelName = params.model ?? env.GENIE_MODEL;
  const mcpUrl = params.mcpUrl ?? env.MCP_SERVER_URL;
  const google = createGoogleGenerativeAI({ apiKey });

  const startedAt = Date.now();
  let ttftMs: number | null = null;
  let fullText = "";

  const mcp = await connectUserMcpTools(mcpUrl, params.bearerToken);

  try {
    const coreMessages: ModelMessage[] = params.messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const result = streamText({
      model: google(modelName),
      system: buildGenieSystemPrompt(params.user, env.HIGH_VALUE_THRESHOLD_INR),
      messages: coreMessages,
      tools: mcp.tools,
      stopWhen: stepCountIs(14),
      temperature: 0.2,
      abortSignal: params.abortSignal,
    });

    const toolStartById = new Map<string, number>();

    for await (const part of result.fullStream) {
      if (part.type === "text-delta") {
        if (ttftMs === null) ttftMs = Date.now() - startedAt;
        fullText += part.text;
        params.onEvent?.({ type: "text-delta", text: part.text });
      } else if (part.type === "tool-call") {
        toolStartById.set(part.toolCallId, Date.now());
        params.onEvent?.({
          type: "tool-call",
          toolCallId: part.toolCallId,
          name: part.toolName,
          input: part.input,
        });
      } else if (part.type === "tool-result") {
        const toolStart = toolStartById.get(part.toolCallId);
        const latencyMs = toolStart ? Date.now() - toolStart : null;
        const out = part.output as Record<string, unknown> | undefined;
        const ok = !(out && out.isError === true);
        const errorCode =
          !ok && out && typeof out.code === "string" ? out.code : null;
        params.onEvent?.({
          type: "tool-result",
          toolCallId: part.toolCallId,
          name: part.toolName,
          ok,
          latency_ms: latencyMs,
          error_code: errorCode,
          output: part.output,
        });
      } else if (part.type === "error") {
        const message =
          part.error instanceof Error
            ? part.error.message
            : typeof part.error === "string"
            ? part.error
            : "Genie model stream failed.";
        throw new Error(message);
      }
    }

    const usage = await result.totalUsage;
    const tokensIn = usage.inputTokens ?? 0;
    const tokensOut = usage.outputTokens ?? 0;
    const totalLatencyMs = Date.now() - startedAt;

    const metrics: TurnMetrics = {
      ttft_ms: ttftMs,
      total_latency_ms: totalLatencyMs,
      tool_calls: mcp.telemetry,
      total_tool_calls: mcp.telemetry.length,
      tokens_in: tokensIn,
      tokens_out: tokensOut,
      estimated_cost_usd: estimateCostUsd(modelName, tokensIn, tokensOut),
    };

    params.onEvent?.({ type: "done", text: fullText, metrics });
    return { text: fullText, metrics };
  } finally {
    await mcp.close();
  }
}
