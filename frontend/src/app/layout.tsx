import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { AstryxThemeProvider } from "@/components/AstryxThemeProvider";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ??
  "https://twiggy-genie.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Twiggy Genie — Smart Food Ordering Assistant",
    template: "%s · Twiggy Genie",
  },
  description:
    "Order food naturally from any AI assistant with automatic diet, allergy, budget, and confirmation protection.",
  openGraph: {
    title: "Twiggy Genie — Smart Food Ordering Assistant",
    description:
      "Order food naturally with automatic diet, allergy, budget, and live road-route tracking.",
    type: "website",
    siteName: "Twiggy Genie",
  },
  twitter: {
    card: "summary_large_image",
    title: "Twiggy Genie — Smart Food Ordering Assistant",
    description:
      "Order food naturally from any AI assistant with code-enforced safety checks.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900">
        <AstryxThemeProvider>{children}</AstryxThemeProvider>
      </body>
    </html>
  );
}
