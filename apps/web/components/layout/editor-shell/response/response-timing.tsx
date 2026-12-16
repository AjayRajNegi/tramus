import type {
  RequestTransport,
  ResponseTiming,
} from "@/lib/store/w/response.store.types";
import { cn } from "@/lib/utils";

type Phase = {
  key: string;
  label: string;
  start: number;
  ms: number;
  className: string;
};

export function timingPhases(t: ResponseTiming): Phase[] {
  const phases: Phase[] = [];
  let at = 0;
  const push = (
    key: string,
    label: string,
    ms: number | undefined,
    className: string,
  ) => {
    if (ms === undefined) return;
    phases.push({ className, key, label, ms, start: at });
    at += ms;
  };
  push("dns", "DNS lookup", t.dns, "bg-sky-500");
  push("connect", "TCP connect", t.connect, "bg-orange-500");
  push("tls", "TLS handshake", t.tls, "bg-purple-500");
  if (t.ttfb !== undefined) {
    push("wait", "Waiting (TTFB)", Math.max(0, t.ttfb - at), "bg-emerald-500");
  }
  push("download", "Download", t.download, "bg-blue-500");
  return phases;
}

export const formatMs = (ms: number) =>
  ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${Math.round(ms)} ms`;

function note(t: ResponseTiming, transport?: RequestTransport) {
  if (t.dns !== undefined || t.connect !== undefined) return null;
  return transport === "extension"
    ? "Connection phases (DNS, connect, TLS) aren't recorded for requests sent through the extension yet."
    : "DNS, connect and TLS times only show when the server sends a Timing-Allow-Origin header.";
}

export function TimingBreakdown({
  timing,
  transport,
  compact = false,
}: {
  timing: ResponseTiming;
  transport?: RequestTransport;
  compact?: boolean;
}) {
  const phases = timingPhases(timing);
  const total = Math.max(timing.total, 1);
  const pct = (ms: number) => `${Math.min(100, (ms / total) * 100)}%`;
  const explain = note(timing, transport);
  const row = "grid grid-cols-[7rem_1fr_4rem] items-center gap-2 text-xs";

  return (
    <div className={cn("space-y-1.5", compact ? "w-64" : "max-w-xl")}>
      {phases.map((p) => (
        <div className={row} key={p.key}>
          <span className={compact ? "" : "text-muted-foreground"}>
            {p.label}
          </span>
          <span className="relative h-1.5 rounded-full bg-current/10">
            <span
              className={cn(
                "absolute inset-y-0 min-w-0.5 rounded-full",
                p.className,
              )}
              style={{ left: pct(p.start), width: pct(p.ms) }}
            />
          </span>
          <span className="text-right tabular-nums">{formatMs(p.ms)}</span>
        </div>
      ))}
      <div className={cn(row, "border-current/15 border-t pt-1.5 font-medium")}>
        <span>Total</span>
        <span />
        <span className="text-right tabular-nums">
          {formatMs(timing.total)}
        </span>
      </div>
      {explain && (
        <p
          className={cn(
            "text-[11px]",
            compact ? "opacity-70" : "text-muted-foreground",
          )}
        >
          {explain}
        </p>
      )}
    </div>
  );
}
