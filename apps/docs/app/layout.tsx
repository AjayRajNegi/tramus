import { RootProvider } from "fumadocs-ui/provider/next";
import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import { SITE } from "@/lib/shared";
import "./global.css";

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-geist-mono",
});

export const metadata: Metadata = {
  description: SITE.description,
  metadataBase: new URL(SITE.url),
  openGraph: { siteName: `${SITE.name} Docs`, type: "website" },
  title: { default: `${SITE.name} Docs`, template: `%s · ${SITE.name} Docs` },
};

export default function Layout({ children }: LayoutProps<"/">) {
  return (
    <html className={fontMono.variable} lang="en" suppressHydrationWarning>
      <body className="flex min-h-screen flex-col">
        <RootProvider>{children}</RootProvider>
      </body>
    </html>
  );
}
