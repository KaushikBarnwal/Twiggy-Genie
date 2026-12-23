import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { dynamicTool, jsonSchema, type ToolSet } from "ai";
import type { ToolTelemetryEntry } from "./telemetry.js";

export interface ConnectedMcpTools {
  tools: ToolSet;
  telemetry: ToolTelemetryEntry[];
  close: () => Promise<void>;
}

/**
 * Connects to Twiggy's own /mcp endpoint using the authenticated user's Bearer token
 * so Genie executes the exact same code path, schemas, and guardrails as external MCP clients.
 */
export async function connectUserMcpTools(
  mcpUrl: string,
  bearerToken: string
): Promise<ConnectedMcpTools> {
  const transport = new StreamableHTTPClientTransport(new URL(mcpUrl), {
    requestInit: {
      headers: {
        Authorization: `Bearer ${bearerToken}`,
      },
    },
  });

  const client = new Client({
    name: "twiggy-genie-agent",
    version: "1.0.0",
  });

  await client.connect(transport);
  const { tools: mcpTools } = await client.listTools();
  const telemetry: ToolTelemetryEntry[] = [];
  const tools: ToolSet = {};

  for (const mcpTool of mcpTools) {
    tools[mcpTool.name] = dynamicTool({
      description: mcpTool.description ?? mcpTool.name,
      inputSchema: jsonSchema(
        mcpTool.inputSchema as Parameters<typeof jsonSchema>[0]
      ),
      execute: async (input) => {
        const started = Date.now();
        try {
          const result = await client.callTool({
            name: mcpTool.name,
            arguments:
              typeof input === "object" && input !== null
                ? (input as Record<string, unknown>)
                : {},
          });

          const textBlock = (
            result.content as Array<{ type: string; text?: string }>
          ).find((c) => c.type === "text");
          let parsed: Record<string, unknown> = {};
          if (textBlock?.text) {
            try {
              parsed = JSON.parse(textBlock.text) as Record<string, unknown>;
            } catch {
              parsed = { text: textBlock.text };
            }
          }

          const ok = !result.isError;
          const errorCode =
            !ok && typeof parsed.code === "string" ? parsed.code : null;

          telemetry.push({
            name: mcpTool.name,
            latency_ms: Date.now() - started,
            ok,
            error_code: errorCode,
          });

          return {
            isError: Boolean(result.isError),
            ...parsed,
          };
        } catch (err) {
          telemetry.push({
            name: mcpTool.name,
            latency_ms: Date.now() - started,
            ok: false,
            error_code: "MCP_CALL_FAILED",
          });
          return {
            ok: false,
            isError: true,
            code: "MCP_CALL_FAILED",
            message: err instanceof Error ? err.message : "Tool execution failed.",
          };
        }
      },
    });
  }

  return {
    tools,
    telemetry,
    close: async () => {
      await client.close();
    },
  };
}
