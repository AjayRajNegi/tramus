import { cn } from "cn";
import { METHOD_STYLES } from "@/lib/request/methods";

/** Coloured method label, e.g. GET in green. */
export function MethodBadge({
  method,
  className,
}: {
  method: keyof typeof METHOD_STYLES;
  className?: string;
}) {
  const style = METHOD_STYLES[method] ?? "";
  return (
    <span
      className={cn(
        "shrink-0 font-mono font-semibold text-[9px] uppercase",
        // Text colour only: drop the tinted background from METHOD_STYLES.
        style
          .split(" ")
          .filter((c) => !c.startsWith("bg-"))
          .join(" "),
        className,
      )}
    >
      {method === "DELETE" ? "DEL" : method === "OPTIONS" ? "OPT" : method}
    </span>
  );
}
