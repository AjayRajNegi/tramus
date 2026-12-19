import type { Metadata } from "next";
export const metadata: Metadata = {
  alternates: { canonical: "/editor" },
  description:
    "Build and send HTTP requests with headers, auth, variables and JSON, form or file bodies, then inspect the response. Free, in your browser.",
  title: "Editor",
};

export default function EditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div>
      {/* <SidebarProvider>
        <EndpointLeftbar /> */}
      {/* <main className="h-svh w-full border-accent/40 border-l-1"> */}
      {children}
      {/* </main> */}
      {/* <Footer />
      </SidebarProvider> */}
    </div>
  );
}
