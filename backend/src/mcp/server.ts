import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middleware/auth.js";
import type { PublicUser } from "../services/auth.service.js";
import { registerCartTools } from "./tools/cart.tools.js";
import { registerCatalogTools } from "./tools/catalog.tools.js";
import { registerOrderTools } from "./tools/order.tools.js";

export function createTwiggyMcpServer(user: PublicUser): McpServer {
  const server = new McpServer(
    {
      name: "twiggy-genie-mcp",
      version: "1.0.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  registerCatalogTools(server, user);
  registerCartTools(server, user);
  registerOrderTools(server, user);

  return server;
}

const router = Router();

// Every MCP request requires a valid per-user Bearer token
router.use(requireAuth);

router.post("/", async (req: Request, res: Response) => {
  const user = req.user!;
  const server = createTwiggyMcpServer(user);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless HTTP mode: horizontally scalable
  });

  res.on("close", () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (err) {
    console.error("[MCP Error]", err);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: "2.0",
        error: {
          code: -32603,
          message: "Internal MCP server error",
        },
        id: null,
      });
    }
  }
});

// Stateless mode does not keep server-initiated SSE streams or sessions open
router.get("/", (_req: Request, res: Response) => {
  res.status(405).json({
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: "Method not allowed. Use POST /mcp with Streamable HTTP.",
    },
    id: null,
  });
});

router.delete("/", (_req: Request, res: Response) => {
  res.status(405).json({
    jsonrpc: "2.0",
    error: {
      code: -32000,
      message: "Method not allowed. Stateless MCP server has no sessions to delete.",
    },
    id: null,
  });
});

export default router;
