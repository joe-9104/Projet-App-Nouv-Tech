import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Providers } from "@/components/providers";
import "./globals.css";

const SITE_URL = (process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000").replace(/\/+$/, "");

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Athenia — Your knowledge. Your pace. Your intelligence.",
    template: "%s · Athenia",
  },
  description:
    "Athenia is an AI-powered university learning companion that transforms your course PDFs into grounded explanations, adaptive quizzes, and personalized study plans.",
  applicationName: "Athenia",
  keywords: [
    "Athenia",
    "AI learning platform",
    "university study assistant",
    "PDF RAG citations",
    "adaptive quizzes",
    "personalized study plan",
    "learner model",
    "focus mode",
  ],
  authors: [{ name: "Athenia" }],
  creator: "Athenia",
  publisher: "Athenia",
  category: "education",
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/apple-icon", sizes: "180x180", type: "image/png" }],
    shortcut: ["/icon.svg"],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "/",
    siteName: "Athenia",
    title: "Athenia — Your knowledge. Your pace. Your intelligence.",
    description:
      "Transform your university courses into personalized learning experiences with page-level PDF citations and a 4-state epistemic learner model.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Athenia — Academic Intelligence Platform",
    description:
      "AI-powered university study workspace with page-cited explanations, adaptive quizzes, and Focus Mode.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: "#111214",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
