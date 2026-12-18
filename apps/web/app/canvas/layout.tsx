import { CanvasBar } from "@/components/canvas/canvas-bar";
import { ConfirmHost } from "@/components/layout/editor-shell/confirm-host";
import { Toaster } from "@/components/ui/sonner";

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
