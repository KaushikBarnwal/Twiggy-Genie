"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Eye, EyeOff, Plug, X } from "lucide-react";
import { getToken } from "@/lib/api";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") ?? "http://localhost:4000";

const ASSISTANT_ACTIONS = [
  "Find restaurants",
  "Browse menus",
  "Add to cart",
  "View cart",
  "Preview order",
  "Place order",
  "Track order",
  "Cancel order",
] as const;

interface McpConnectModalProps {
  open: boolean;
  onClose: () => void;
}

export function McpConnectModal({ open, onClose }: McpConnectModalProps) {
  const [revealToken, setRevealToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const token = getToken() ?? "<your-bearer-token>";
  const mcpUrl = `${API_URL}/mcp`;
  const maskedToken =
    token.length > 20
      ? `${token.slice(0, 12)}...${token.slice(-8)}`
      : "••••••••••••";
  const displayedToken = revealToken ? token : maskedToken;

  const buildClientConfig = (value: string) =>
    JSON.stringify(
      {
        mcpServers: {
          "twiggy-genie": {
            type: "http",
            url: mcpUrl,
            headers: {
              Authorization: `Bearer ${value}`,
            },
          },
        },
      },
      null,
      2
    );

  const buildCurlSnippet = (value: string) => `curl -X POST ${mcpUrl} \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json, text/event-stream" \\
  -H "Authorization: Bearer ${value}" \\
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

  const clientConfig = buildClientConfig(token);
  const displayedClientConfig = buildClientConfig(displayedToken);
  const curlSnippet = buildCurlSnippet(token);
  const displayedCurlSnippet = buildCurlSnippet(displayedToken);

  const copy = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((c) => (c === key ? null : c)), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="mcp-modal-title"
        className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 bg-white border-b border-slate-200 px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="h-8 w-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center">
              <Plug className="h-4 w-4" />
            </span>
            <div>
              <h2 id="mcp-modal-title" className="text-sm font-bold text-slate-900">
                Connect an AI Assistant
              </h2>
              <p className="text-[11px] text-slate-500">
                Order from Cursor, Claude, or another assistant with the same safety checks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Endpoint */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Assistant connection link</span>
              <button
                type="button"
                onClick={() => void copy("url", mcpUrl)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
              >
                {copiedKey === "url" ? (
                  <>
                    <Check className="h-3 w-3" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy
                  </>
                )}
              </button>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 break-all">
              {mcpUrl}
            </div>
          </div>

          {/* Bearer Token */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Your private access key</span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setRevealToken((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  {revealToken ? (
                    <>
                      <EyeOff className="h-3 w-3" /> Hide
                    </>
                  ) : (
                    <>
                      <Eye className="h-3 w-3" /> Show
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => void copy("token", token)}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
                >
                  {copiedKey === "token" ? (
                    <>
                      <Check className="h-3 w-3" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" /> Copy
                    </>
                  )}
                </button>
              </div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-800 break-all">
              {revealToken ? token : maskedToken}
            </div>
          </div>

          {/* Client JSON */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Ready-to-paste setup (Cursor & compatible apps)</span>
              <button
                type="button"
                onClick={() => void copy("config", clientConfig)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:text-orange-700 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === "config" ? (
                  <>
                    <Check className="h-3 w-3" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy JSON
                  </>
                )}
              </button>
            </div>
            <pre className="rounded-lg border border-slate-200 bg-slate-900 text-slate-100 p-3 font-mono text-[11px] overflow-x-auto max-h-40">
              {displayedClientConfig}
            </pre>
          </div>

          {/* Quick curl */}
          <div className="space-y-1">
            <div className="flex items-center justify-between text-xs font-medium text-slate-700">
              <span>Quick connection check</span>
              <button
                type="button"
                onClick={() => void copy("curl", curlSnippet)}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-orange-600 hover:text-orange-700 cursor-pointer"
              >
                {copiedKey === "curl" ? (
                  <>
                    <Check className="h-3 w-3" /> Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" /> Copy command
                  </>
                )}
              </button>
            </div>
            <pre className="rounded-lg border border-slate-200 bg-slate-50 text-slate-800 p-3 font-mono text-[11px] overflow-x-auto">
              {displayedCurlSnippet}
            </pre>
          </div>

          {/* Action list */}
          <div className="space-y-1.5">
            <div className="text-xs font-medium text-slate-700">
              What your assistant can do (8 actions)
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ASSISTANT_ACTIONS.map((label) => (
                <span
                  key={label}
                  className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] text-slate-700"
                >
                  {label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
