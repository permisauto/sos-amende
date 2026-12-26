import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { SessionProvider } from "next-auth/react";
import "./globals.css";
import { NotificationProvider } from "@/components/NotificationToast";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

function getBaseUrl(): URL {
  // Repli dynamique : en production, jamais localhost — domaine réel de
  // l'app ; localhost réservé au dev local.
  const raw =
    process.env.NEXT_PUBLIC_APP_URL ??
    (process.env.NODE_ENV === "production"
      ? "https://recours-permis-pv.com"
      : "http://localhost:3000");
  // Strip BOM (U+FEFF) anywhere, quotes, and whitespace — Vercel CLI on Windows may inject BOM
  const cleaned = raw.replace(/\uFEFF/g, "").replace(/^"+|"+$/g, "").trim();
  try {
    return new URL(cleaned);
  } catch {
    return new URL("https://sos-amende.vercel.app");
  }
}

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Recours Permis PV : Contester une amende ou une suspension de permis",
    template: "%s · Recours Permis PV",
  },
  description:
    "Analysez gratuitement votre avis de contravention ou décision de suspension de permis (48SI, référé). Générez votre lettre de recours juridique en 3 minutes.",
  metadataBase: getBaseUrl(),
  alternates: { canonical: "/" },
  openGraph: {
    title: "Recours Permis PV : Contester une amende ou une suspension de permis",
    description:
      "Analysez gratuitement votre avis de contravention ou décision de suspension de permis (48SI, référé). Générez votre lettre de recours juridique en 3 minutes.",
    url: "/",
    siteName: "Recours Permis PV",
    locale: "fr_FR",
    type: "website",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Recours Permis PV" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Recours Permis PV : Contester une amende ou une suspension de permis",
    description:
      "Analysez gratuitement votre avis de contravention ou décision de suspension de permis (48SI, référé). Générez votre lettre de recours juridique en 3 minutes.",
    images: ["/og-image.png"],
  },
  robots: { index: true, follow: true },
  // Vérification Google Search Console : renseigner
  // NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION dans Vercel (valeur = le "content"
  // fourni par Google, méthode « Balise HTML »). Vide = balise absente.
  verification: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : undefined,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-white text-zinc-900">
        <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 rounded bg-zinc-900 px-4 py-2 text-white">
          Aller au contenu principal
        </a>
        <SessionProvider>
          <main id="main">{children}</main>
          <NotificationProvider />
        </SessionProvider>
      </body>
    </html>
  );
}
