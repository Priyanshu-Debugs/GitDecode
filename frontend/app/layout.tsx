import type { Metadata, Viewport } from "next";
import { Rethink_Sans, Geist_Mono } from "next/font/google";
import AnalyticsTracker from "./components/AnalyticsTracker";
import { ToastProvider } from "./components/ToastProvider";
import "./globals.css";

const rethinkSans = Rethink_Sans({
  variable: "--font-rethink-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "GitDecode — Understand any codebase in minutes",
  description:
    "Deterministic AST knowledge graphs, interactive architecture diagrams, blast radius analysis, and cited code Q&A for engineering teams.",
  icons: {
    icon: "/icon.svg",
    shortcut: "/icon.svg",
    apple: "/icon.svg",
  },
  keywords: [
    "codebase intelligence",
    "AST knowledge graph",
    "vectorless RAG",
    "architecture diagrams",
    "blast radius analysis",
    "developer tools",
  ],
  authors: [{ name: "GitDecode" }],
  openGraph: {
    title: "GitDecode — Understand any codebase in minutes",
    description:
      "Parse GitHub repositories into deterministic AST graphs, trace call dependencies, and get answers cited to exact source lines.",
    type: "website",
    siteName: "GitDecode",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#FFFFFF",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${rethinkSans.variable} ${geistMono.variable}`}
    >
      <body>
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <AnalyticsTracker />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
