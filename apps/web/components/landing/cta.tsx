import { cn } from "cn";
import Link from "next/link";
import type { ComponentProps } from "react";

const base =
  "inline-flex h-10 items-center justify-center gap-2 rounded-[8px] border px-5 font-mono text-xs uppercase tracking-[0.14em] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";

const variants = {
  outline: "border-border bg-background text-foreground hover:bg-muted",
  primary:
    "border-foreground bg-foreground text-background hover:bg-foreground/85",
};

/** Landing-page call to action: a link styled as a tall, mono button. */
export function CtaLink({
  variant = "primary",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: keyof typeof variants }) {
  return <Link className={cn(base, variants[variant], className)} {...props} />;
}

/** Three connected steps: the canvas, as a mark. */
export function TramusMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={className}
      fill="none"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        d="M12 7.5v3.5M12 11 6.5 16M12 11l5.5 5"
        stroke="currentColor"
        strokeLinecap="round"
        strokeWidth="1.6"
      />
      <rect
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.6"
        width="7"
        x="8.5"
        y="2.5"
      />
      <rect
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.6"
        width="7"
        x="3"
        y="16.5"
      />
      <rect
        fill="currentColor"
        height="5"
        rx="1.2"
        stroke="currentColor"
        strokeWidth="1.6"
        width="7"
        x="14"
        y="16.5"
      />
    </svg>
  );
}
