"use client";

import { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Loader2,
  ShieldAlert,
  Wrench,
  XCircle,
} from "lucide-react";
import type { ToolTraceItem } from "@/lib/types";

interface ToolCallTraceProps {
  items: ToolTraceItem[];
}

export function ToolCallTrace({ items }: ToolCallTraceProps) {
  const [groupOpen, setGroupOpen] = useState(false);

  if (!items || items.length === 0) return null;

  // Single tool call renders directly as one clean pill
  if (items.length === 1) {
    return (
      <div className="mb-2">
        <ToolCallPill item={items[0]!} />
      </div>
    );
  }

  const hasRunning = items.some((i) => i.status === "running");
  const blockedCount = items.filter((i) => i.status === "blocked").length;
  const errorCount = items.filter((i) => i.status === "error").length;
  const totalMs = items.reduce((sum, i) => sum + (i.latency_ms ?? 0), 0);

  return (
    <div className="mb-2 rounded-xl border border-slate-200 bg-slate-50/80 overflow-hidden">
      <button
        type="button"
        onClick={() => setGroupOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-3 py-1.5 text-xs text-slate-700 hover:bg-slate-100/80 transition cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-slate-500 uppercase tracking-wide text-[10px]">
            Tools
          </span>
          <span className="font-medium text-slate-800">
            {items.length} tool calls
          </span>
          {blockedCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 text-amber-900 px-1.5 py-0.5 text-[10px] font-semibold">
              <ShieldAlert className="h-3 w-3" /> {blockedCount} blocked
            </span>
          )}
          {errorCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 text-red-800 px-1.5 py-0.5 text-[10px] font-semibold">
              <XCircle className="h-3 w-3" /> {errorCount} error
            </span>
          )}
        </span>

        <span className="flex items-center gap-2 shrink-0">
          <span className="flex items-center gap-0.5">
            {items.map((item) =>
              item.status === "running" ? (
                <Loader2 key={item.toolCallId} className="h-3.5 w-3.5 animate-spin text-slate-500" />
              ) : item.status === "success" ? (
                <CheckCircle2 key={item.toolCallId} className="h-3.5 w-3.5 text-emerald-600" />
              ) : item.status === "blocked" ? (
                <ShieldAlert key={item.toolCallId} className="h-3.5 w-3.5 text-amber-600" />
              ) : (
                <XCircle key={item.toolCallId} className="h-3.5 w-3.5 text-red-600" />
              )
            )}
          </span>
          {!hasRunning && totalMs > 0 && (
            <span className="font-mono text-[11px] text-slate-400">
              {totalMs}ms
            </span>
          )}
          {groupOpen ? (
            <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
          )}
        </span>
      </button>

      {groupOpen && (
        <div className="border-t border-slate-200 p-2 space-y-1.5 bg-white/70">
          {items.map((item) => (
            <ToolCallPill key={item.toolCallId} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

function ToolCallPill({ item }: { item: ToolTraceItem }) {
  const [open, setOpen] = useState(false);

  const styleMap = {
    running: "border-slate-200 bg-slate-50 text-slate-700",
    success: "border-emerald-200 bg-emerald-50/70 text-emerald-800",
    blocked: "border-amber-300 bg-amber-50 text-amber-900",
    error: "border-red-200 bg-red-50 text-red-800",
  };

  const Icon =
    item.status === "running"
      ? Loader2
      : item.status === "success"
      ? CheckCircle2
      : item.status === "blocked"
      ? ShieldAlert
      : XCircle;

  return (
    <div className={`rounded-lg border text-xs ${styleMap[item.status]}`}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-left cursor-pointer"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <Icon
            className={`h-3.5 w-3.5 shrink-0 ${
              item.status === "running" ? "animate-spin" : ""
            }`}
          />
          <Wrench className="h-3 w-3 opacity-60 shrink-0" />
          <span className="font-mono font-medium truncate">{item.name}</span>
          {item.error_code && (
            <span className="px-1.5 py-0.5 rounded bg-white/80 border border-current/20 font-mono text-[10px] font-semibold">
              {item.error_code}
            </span>
          )}
        </span>
        <span className="flex items-center gap-1.5 shrink-0 opacity-80">
          {item.latency_ms !== null && (
            <span className="font-mono">{item.latency_ms}ms</span>
          )}
          {open ? (
            <ChevronDown className="h-3.5 w-3.5" />
          ) : (
            <ChevronRight className="h-3.5 w-3.5" />
          )}
        </span>
      </button>

      {open && (
        <div className="border-t border-current/15 bg-white/70 px-2.5 py-2 space-y-2 rounded-b-lg text-slate-800">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-0.5">
              Input
            </div>
            <pre className="font-mono text-[11px] whitespace-pre-wrap break-all max-h-36 overflow-auto bg-slate-50 rounded p-1.5 border border-slate-200">
              {JSON.stringify(item.input ?? {}, null, 2)}
            </pre>
          </div>
          {item.output !== undefined && (
            <div>
              <div className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mb-0.5">
                Output
              </div>
              <pre className="font-mono text-[11px] whitespace-pre-wrap break-all max-h-48 overflow-auto bg-slate-50 rounded p-1.5 border border-slate-200">
                {JSON.stringify(item.output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
