import { ArrowRight } from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import CompareDemo from "@/components/compare-drag-demo";
import { CtaLink, TramusMark } from "@/components/landing/cta";
import { HeroShowcase } from "@/components/landing/hero-showcase";
import { SITE } from "@/lib/site";

// Title, description and social cards come from the root layout's defaults.
export const metadata: Metadata = { alternates: { canonical: "/" } };

/** Structured data, so search engines know this is a free web app. */
const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  applicationCategory: "DeveloperApplication",
  browserRequirements: "Requires a modern web browser with JavaScript",
  description: SITE.description,
  featureList: [
    "Send HTTP requests from the browser",
    "Environment variables",
    "JSON, form, raw, file and multipart bodies",
    "Visual canvas of request flows",
    "Forkable scenarios",
    "cURL and fetch code snippets",
  ],
  image: `${SITE.url}/opengraph-image.png`,
  isAccessibleForFree: true,
  name: SITE.name,
  offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
  operatingSystem: "Any",
  sameAs: [SITE.repo],
  url: SITE.url,
};

/** Serif headline face, loaded in the (public) layout. */
const display = "[font-family:var(--font-display)] font-normal";

const FEATURES = [
  {
    alt: "The editor showing a GET request whose response is rendered as an image",
    body: "Tramus runs entirely in the browser, so there's nothing to download or set up. Build requests with auth, headers, params and JSON, form or file bodies, then read the response pretty-printed, raw, or rendered as an image.",
    height: 1055,
    image: "/landing/feature-browser.webp",
    label: "01 / No install",
    points: [
      "{{variables}} that switch with your environment",
      "Status, timing and size on every response",
      "Workspaces saved right in your browser",
    ],
    title: (
      <>
        Open a tab. <em>Start testing.</em>
      </>
    ),
  },
  {
    alt: "The canvas: fetch and create a post, then update, patch or delete it, with a details panel open",
    body: "Every request becomes a step on the canvas. Link steps to show what follows what, send them from there, and fork a new scenario from any step to try another path without losing the original.",
    height: 1160,
    image: "/landing/feature-canvas.webp",
    label: "02 / Canvas",
    points: [
      "Drag endpoints in and connect the steps",
      "Each step shows its latest result",
      "Fork a scenario from any step",
    ],
    title: (
      <>
        See the <em>whole flow</em>, not just one call.
      </>
    ),
  },
];

export default function Home() {
  return (
    <>
      <script
        // Static JSON-LD; "<" is escaped so it can never close the script tag.
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c"),
        }}
        type="application/ld+json"
      />
      {/* Hero */}
      <section className="mx-auto flex max-w-6xl flex-col items-center px-6 pt-20 text-center sm:pt-28">
        <Link
          className="group flex items-stretch overflow-hidden rounded-[8px] border border-foreground/80 text-sm transition-colors hover:bg-muted"
          href="/canvas"
        >
          <span className="flex items-center bg-foreground px-2.5 font-mono text-[11px] text-background uppercase tracking-[0.14em]">
            New
          </span>
          <span className="flex items-center gap-1.5 px-3 py-1.5">
            Canvas: see how requests connect
            <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </span>
        </Link>

        <h1
          className={`${display} mt-8 max-w-4xl text-5xl leading-[1.02] tracking-tight sm:text-7xl md:text-[5.5rem]`}
        >
          API testing that lives in{" "}
          <em className="whitespace-nowrap">your browser</em>
        </h1>

        <p className="mt-6 max-w-xl text-balance text-lg text-muted-foreground leading-relaxed">
          Send requests, read responses and map how they connect on a visual
          canvas. Open a tab and start: there's nothing to download.
        </p>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3">
          <CtaLink href="/canvas" variant="outline">
            See the canvas
          </CtaLink>
          <CtaLink href="/editor">Start testing</CtaLink>
        </div>
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-4 sm:mt-20 sm:px-6">
        <HeroShowcase />
      </section>

      <CompareDemo />

      {/* Features */}
      <section className="mx-auto max-w-6xl px-6 py-24 sm:py-32">
        <p className="font-mono text-muted-foreground text-xs uppercase tracking-[0.16em]">
          What you get
        </p>
        <h2
          className={`${display} mt-3 max-w-2xl text-4xl leading-tight tracking-tight sm:text-5xl`}
        >
          One request, <em>two ways</em> to look at it.
        </h2>

        <div className="mt-16 space-y-24 sm:space-y-32">
          {FEATURES.map((f, i) => (
            <article
              className="grid items-center gap-10 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-14"
              key={f.label}
            >
              <div className={i % 2 === 1 ? "md:order-2" : undefined}>
                <p className="font-mono text-muted-foreground text-xs uppercase tracking-[0.16em]">
                  {f.label}
                </p>
                <h3
                  className={`${display} mt-3 text-3xl leading-tight tracking-tight sm:text-4xl`}
                >
                  {f.title}
                </h3>
                <p className="mt-4 text-muted-foreground leading-relaxed">
                  {f.body}
                </p>
                <ul className="mt-6 space-y-2.5 border-border border-t pt-6 font-mono text-[13px]">
                  {f.points.map((point) => (
                    <li className="flex gap-3" key={point}>
                      <span
                        aria-hidden
                        className="mt-[0.45em] size-1.5 shrink-0 bg-foreground"
                      />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>

              <div
                className={`overflow-hidden rounded-[12px] border border-border bg-muted shadow-[0_24px_60px_-30px_rgba(0,0,0,0.35)] ${
                  i % 2 === 1 ? "md:order-1" : ""
                }`}
              >
                <Image
                  alt={f.alt}
                  className="h-auto w-full"
                  height={f.height}
                  sizes="(min-width: 1152px) 640px, (min-width: 768px) 58vw, 100vw"
                  src={f.image}
                  width={1600}
                />
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Closing call to action */}
      <section className="border-border border-t">
        <div className="mx-auto flex max-w-6xl flex-col items-center px-6 py-24 text-center">
          <h2
            className={`${display} text-4xl leading-tight tracking-tight sm:text-6xl`}
          >
            Ready when <em>your browser</em> is.
          </h2>
          <p className="mt-4 text-muted-foreground">
            No install, no setup. Your first request is one click away.
          </p>
          <CtaLink className="mt-8" href="/editor">
            Start testing
          </CtaLink>
        </div>
      </section>

      <footer className="border-border border-t">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-8 font-mono text-muted-foreground text-xs uppercase tracking-[0.14em]">
          <span className="flex items-center gap-2 text-foreground">
            <TramusMark className="size-4" />
            Tramus
          </span>
          <nav className="flex gap-6">
            <Link className="hover:text-foreground" href="/editor">
              Editor
            </Link>
            <Link className="hover:text-foreground" href="/canvas">
              Canvas
            </Link>
            <a
              className="hover:text-foreground"
              href={SITE.repo}
              rel="noopener"
              target="_blank"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </>
  );
}
