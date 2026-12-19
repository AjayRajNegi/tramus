"use client";

import { IconArrowsHorizontal } from "@tabler/icons-react";
import { cn } from "cn";
import Image from "next/image";
import {
  type KeyboardEvent,
  type PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

const SHOT = { height: 1384, width: 2200 };
const SPLIT = 0.5;
const LABEL_MIN = 0.14;
const SWEEP = { delay: 500, duration: 2600, stops: [SPLIT, 0.3, 0.7, SPLIT] };

const ease = (t: number) => 0.5 - Math.cos(Math.PI * t) / 2;

export function HeroShowcase() {
  const [split, setSplit] = useState(SPLIT);
  const [dragging, setDragging] = useState(false);
  const [touched, setTouched] = useState(false);
  const touchedRef = useRef(false);
  const frame = useRef<HTMLDivElement>(null);

  const markTouched = () => {
    touchedRef.current = true;
    setTouched(true);
  };

  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let raf = 0;
    const play = () => {
      const start = performance.now() + SWEEP.delay;
      const segments = SWEEP.stops.length - 1;
      const tick = (now: number) => {
        if (touchedRef.current) return;
        const t = Math.min(1, Math.max(0, (now - start) / SWEEP.duration));
        const i = Math.min(segments - 1, Math.floor(t * segments));
        const from = SWEEP.stops[i];
        const to = SWEEP.stops[i + 1];
        setSplit(from + (to - from) * ease(t * segments - i));
        if (t < 1) raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        play();
      },
      { threshold: 0.5 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(raf);
    };
  }, []);

  const moveTo = (clientX: number) => {
    const rect = frame.current?.getBoundingClientRect();
    if (!rect) return;
    setSplit(Math.min(1, Math.max(0, (clientX - rect.left) / rect.width)));
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    markTouched();
    setDragging(true);
    moveTo(e.clientX);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (dragging) moveTo(e.clientX);
  };
  const stopDragging = () => setDragging(false);

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.1 : 0.05;
    const next =
      e.key === "ArrowLeft"
        ? split - step
        : e.key === "ArrowRight"
          ? split + step
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? 1
              : null;
    if (next === null) return;
    e.preventDefault();
    markTouched();
    setSplit(Math.min(1, Math.max(0, next)));
  };

  const pct = `${split * 100}%`;

  return (
    <div
      className={cn(
        "relative w-full touch-pan-y select-none overflow-hidden rounded-[14px] border border-border bg-muted shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)]",
        dragging ? "cursor-grabbing" : "cursor-grab",
      )}
      onLostPointerCapture={stopDragging}
      onPointerCancel={stopDragging}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={stopDragging}
      ref={frame}
      style={{ aspectRatio: SHOT.width / SHOT.height }}
    >
      <Layer
        alt="The Tramus canvas: requests drawn as connected steps, with a details panel and the scenarios sidebar"
        src="/landing/canvas.webp"
      />
      <Layer
        alt="The Tramus editor: a POST request with a JSON body and its 201 response"
        clip={`inset(0 ${100 - split * 100}% 0 0)`}
        src="/landing/editor.webp"
      />

      <Caption
        hidden={split < LABEL_MIN}
        style={{ right: `calc(100% - ${pct} + 1rem)` }}
      >
        Editor
      </Caption>
      <Caption
        hidden={split > 1 - LABEL_MIN}
        style={{ left: `calc(${pct} + 1rem)` }}
      >
        Canvas
      </Caption>

      <div
        aria-hidden
        className="pointer-events-none absolute inset-y-0 z-30 w-px bg-gradient-to-b from-[5%] from-transparent via-indigo-500 to-[95%] to-transparent"
        style={{ left: pct }}
      >
        <div className="absolute top-1/2 left-0 h-full w-36 -translate-y-1/2 bg-gradient-to-r from-indigo-400 via-transparent to-transparent opacity-50 [mask-image:radial-gradient(100px_at_left,white,transparent)]" />
        <div className="absolute top-1/2 left-0 h-1/2 w-10 -translate-y-1/2 bg-gradient-to-r from-cyan-400 via-transparent to-transparent [mask-image:radial-gradient(50px_at_left,white,transparent)]" />
      </div>
      <div
        aria-label="Reveal the editor or the canvas"
        aria-orientation="horizontal"
        aria-valuemax={100}
        aria-valuemin={0}
        aria-valuenow={Math.round(split * 100)}
        aria-valuetext={`${Math.round(split * 100)}% editor`}
        className="absolute top-1/2 z-40 flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-black shadow-[0_4px_16px_rgba(0,0,0,0.35)] outline-none ring-1 ring-black/10 transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
        onKeyDown={onKeyDown}
        role="slider"
        style={{ left: pct }}
        tabIndex={0}
      >
        {!touched && (
          <span
            aria-hidden
            className="absolute inset-0 animate-ping rounded-full bg-white/70 motion-reduce:hidden"
          />
        )}
        <IconArrowsHorizontal className="relative size-5" stroke={2} />
      </div>

      <span
        aria-hidden
        className={cn(
          "pointer-events-none absolute top-1/2 z-40 mt-8 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/80 px-3 py-1.5 font-mono text-[10px] text-white uppercase tracking-[0.16em] shadow-lg ring-1 ring-white/15 backdrop-blur transition-opacity duration-500",
          touched && "opacity-0",
        )}
        style={{ left: pct }}
      >
        Drag to compare
      </span>
    </div>
  );
}

function Layer({
  src,
  alt,
  clip,
}: {
  src: string;
  alt: string;
  clip?: string;
}) {
  return (
    <div className="absolute inset-0" style={{ clipPath: clip }}>
      <Image
        alt={alt}
        className="absolute inset-0 h-full w-full select-none"
        draggable={false}
        height={SHOT.height}
        priority
        sizes="(min-width: 1200px) 1152px, 100vw"
        src={src}
        width={SHOT.width}
      />
    </div>
  );
}

function Caption({
  children,
  hidden,
  style,
}: {
  children: React.ReactNode;
  hidden: boolean;
  style: React.CSSProperties;
}) {
  return (
    <span
      aria-hidden
      className={cn(
        "pointer-events-none absolute bottom-4 z-20 hidden rounded-full border border-border/60 bg-background/90 px-2.5 py-1 font-mono text-[10px] text-foreground uppercase tracking-[0.16em] backdrop-blur transition-opacity sm:block",
        hidden && "opacity-0",
      )}
      style={style}
    >
      {children}
    </span>
  );
}
