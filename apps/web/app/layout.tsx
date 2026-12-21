import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { SITE } from "@/lib/site";
import ReactQueryProvider from "@/provider/QueryProvider";
import { ThemeProvider } from "@/provider/theme-provider";

const fontSans = Geist({
  subsets: ["latin"],
  variable: "--font-sans",
});

const fontMono = Geist_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  appleWebApp: { title: SITE.name },
  applicationName: SITE.name,
  category: "developer tools",
  description: SITE.description,
  keywords: [
    "API testing",
    "API client",
    "REST client",
    "HTTP client",
    "browser API tester",
    "API workflow",
    "request canvas",
    "online API testing tool",
  ],
  metadataBase: new URL(SITE.url),
  openGraph: {
    description: SITE.description,
    locale: "en_US",
    siteName: SITE.name,
    title: `${SITE.name}: ${SITE.tagline}`,
    type: "website",
    url: "/",
  },
  title: {
    default: `${SITE.name}: ${SITE.tagline}`,
    template: `%s · ${SITE.name}`,
  },
  twitter: {
    card: "summary_large_image",
    description: SITE.description,
    title: `${SITE.name}: ${SITE.tagline}`,
  },
  verification: {
    google: "0rW7Ax8E_vRxhxKq9yzXBLNOBr5SccuoZLtcdx0tKJc",
  },
};

export const viewport: Viewport = {
  themeColor: [
    { color: "#ffffff", media: "(prefers-color-scheme: light)" },
    { color: "#0a0a0a", media: "(prefers-color-scheme: dark)" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${fontSans.variable} ${fontMono.variable} antialiased`}>
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          disableTransitionOnChange
          enableSystem
        >
          <ReactQueryProvider>{children}</ReactQueryProvider>
        </ThemeProvider>
        <Analytics />
      </body>
    </html>
  );
}
