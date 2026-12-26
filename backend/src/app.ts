import cors from "cors";
import express from "express";
import helmet from "helmet";
import { getEnv } from "./config/env.js";
import mcpRouter from "./mcp/server.js";
import { errorHandler } from "./middleware/error.js";
import authRoutes from "./routes/auth.routes.js";
import cartRoutes from "./routes/cart.routes.js";
import catalogRoutes from "./routes/catalog.routes.js";
import chatRoutes from "./routes/chat.routes.js";
import evalRoutes from "./routes/eval.routes.js";
import orderRoutes from "./routes/order.routes.js";
import profileRoutes from "./routes/profile.routes.js";

export function createApp() {
  const env = getEnv();
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req, res) => {
    res.json({
      ok: true,
      service: "twiggy-genie-api",
      time: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/profile", profileRoutes);
  app.use("/api/eval", evalRoutes);
  app.use("/api/catalog", catalogRoutes);
  app.use("/api/cart", cartRoutes);
  app.use("/api/orders", orderRoutes);
  app.use("/api/chat", chatRoutes);

  // Remote MCP server (Streamable HTTP, per-user bearer auth)
  app.use("/mcp", mcpRouter);

  app.use((req, res) => {
    res.status(404).json({
      ok: false,
      code: "NOT_FOUND",
      message: `Route ${req.method} ${req.path} not found.`,
    });
  });

  app.use(errorHandler);

  return app;
}
