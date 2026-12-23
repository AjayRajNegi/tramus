"use client";

import Link from "next/link";
import { CtaLink, TramusMark } from "@/components/landing/cta";
import { ModeToggle } from "@/components/layout/mode-toggle";
import { SITE } from "@/lib/site";

const NAV = [
  { href: "/editor", label: "Editor" },
  { href: "/canvas", label: "Canvas" },
];

export function Header() {
  return (
    <header className="sticky top-0 z-40 bg-background/80 backdrop-blur">
      <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
        <Link
          className="flex items-center gap-2 font-mono text-sm uppercase tracking-[0.22em]"
          href="/"
        >
          <TramusMark className="size-5" />
          Tramus
        </Link>

        <div className="hidden items-center gap-8 font-mono text-xs uppercase tracking-[0.14em] md:flex">
          {NAV.map((item) => (
            <Link
              className="text-muted-foreground transition-colors hover:text-foreground"
              href={item.href}
              key={item.href}
            >
              {item.label}
            </Link>
          ))}
          <a
            className="text-muted-foreground transition-colors hover:text-foreground"
            href={SITE.docsUrl}
          >
            Docs
          </a>
        </div>

        <div className="flex items-center gap-2">
          <ModeToggle />
          <CtaLink className="h-9 px-4" href="/editor">
            Open editor
          </CtaLink>
        </div>
      </nav>
    </header>
  );
}
