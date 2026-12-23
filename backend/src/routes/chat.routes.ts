import { Router } from "express";
import { z } from "zod";
import { runGenieTurn } from "../agent/genie.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();
router.use(requireAuth);

const chatRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().min(1).max(8000),
      })
    )
    .min(1)
    .max(60),
});

/**
 * POST /api/chat
 * Streams Server-Sent Events (text-delta, tool-call, tool-result, done, error).
 * Genie calls Twiggy's real /mcp endpoint with the authenticated user's Bearer token.
 */
router.post("/", async (req, res, next) => {
  try {
    const parsed = chatRequestSchema.parse(req.body);
    const user = req.user!;
    const bearerToken = req.bearerToken!;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.setHeader("X-Accel-Buffering", "no");
    res.flushHeaders?.();

    const abortController = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) {
        abortController.abort();
      }
    });

    const writeEvent = (event: unknown) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(event)}\n\n`);
      }
    };

    try {
      await runGenieTurn({
        user,
        bearerToken,
        messages: parsed.messages,
        abortSignal: abortController.signal,
        onEvent: writeEvent,
      });
    } catch (err) {
      if (!abortController.signal.aborted) {
        const message =
          err instanceof Error ? err.message : "Genie encountered an error.";
        console.error("[Genie Chat Error]", err);
        writeEvent({ type: "error", message });
      }
    } finally {
      if (!res.writableEnded) {
        res.end();
      }
    }
  } catch (err) {
    next(err);
  }
});

export default router;
