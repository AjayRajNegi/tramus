import { cn } from "cn";
import Image from "next/image";

/** Both screenshots are cropped just inside the browser window's bezel. */
const SHOT = { height: 1384, width: 2200 };
/**
 * Where the editor hands over to the canvas, as a fraction of the window's
 * width. The two screenshots share the same window frame, so the editor's
 * left part and the canvas's right part join into one browser window. The
 * seam sits on the left border of the canvas's details panel: the only gap
 * between nodes, so no step is cut in half and the border doubles as a divider.
 */
const SPLIT = 0.5;

/**
 * The hero image: one browser window, the editor (light) on the left and the
 * canvas (dark) on the right, cut from two screenshots of the same window.
 */
export function HeroShowcase() {
  return (
    <div
      className="flex w-full overflow-hidden rounded-[14px] border border-border bg-muted shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)]"
      // The window's own shape: each panel shows its slice at full size.
      style={{ aspectRatio: SHOT.width / SHOT.height }}
    >
      <Panel
        alt="The Tramus editor: a POST request with a JSON body and its 201 response"
        caption="Editor"
        side="left"
        src="/landing/editor.webp"
        width={SPLIT}
      />
      <Panel
        alt="The Tramus canvas: requests drawn as connected steps, with a details panel and the scenarios sidebar"
        caption="Canvas"
        side="right"
        src="/landing/canvas.webp"
        width={1 - SPLIT}
      />
    </div>
  );
}

function Panel({
  src,
  alt,
  caption,
  side,
  width,
  className,
}: {
  src: string;
  alt: string;
  caption: string;
  /** Which edge of the screenshot this panel keeps. */
  side: "left" | "right";
  /** Share of the window's width this panel takes. */
  width: number;
  className?: string;
}) {
  return (
    <figure
      className={cn("relative h-full shrink-0 overflow-hidden", className)}
      style={{ width: `${width * 100}%` }}
    >
      {/* Full window size, pinned to one edge: the panel clips the rest. */}
      <Image
        alt={alt}
        className={cn(
          "absolute inset-y-0 h-full w-auto max-w-none select-none",
          side === "left" ? "left-0" : "right-0",
        )}
        draggable={false}
        height={SHOT.height}
        priority
        sizes="(min-width: 1200px) 1152px, 100vw"
        src={src}
        width={SHOT.width}
      />
      <figcaption
        className={cn(
          "absolute bottom-4 hidden rounded-full border border-border/60 bg-background/90 px-2.5 py-1 font-mono text-[10px] text-foreground uppercase tracking-[0.16em] backdrop-blur sm:block",
          // Next to the seam, so each label sits over its own half.
          side === "left" ? "right-4" : "left-4",
        )}
      >
        {caption}
      </figcaption>
    </figure>
  );
}
