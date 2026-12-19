import { Instrument_Serif } from "next/font/google";
import { Header } from "@/components/layout/header";

/** Headline face for the public pages; the app itself stays mono. */
const display = Instrument_Serif({
  style: ["normal", "italic"],
  subsets: ["latin"],
  variable: "--font-display",
  weight: "400",
});

export default function PublicLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${display.variable} min-h-screen bg-background text-foreground`}
    >
      <Header />
      <main>{children}</main>
    </div>
  );
}
