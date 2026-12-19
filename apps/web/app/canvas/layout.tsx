import type { Metadata } from "next";
import { CanvasBar } from "@/components/canvas/canvas-bar";
import { ConfirmHost } from "@/components/layout/editor-shell/confirm-host";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  alternates: { canonical: "/canvas" },
  description:
    "Map how your API requests connect: link steps, send them from the canvas and fork scenarios to try another path. Free, in your browser.",
  title: "Canvas",
};

export default function CanvasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <main className="flex h-dvh w-full flex-col overflow-hidden">
      <CanvasBar />
      <div className="min-h-0 flex-1">{children}</div>
      <ConfirmHost />
      <Toaster position="bottom-center" />
    </main>
  );
}
