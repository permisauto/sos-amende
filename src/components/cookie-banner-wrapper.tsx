"use client";

import dynamic from "next/dynamic";

// `next/dynamic` avec `ssr: false` n'est autorisé que dans un client
// component : ce wrapper permet au bandeau cookies (qui lit localStorage) de
// n'être monté que côté client, sans mismatch d'hydration.
const CookieBanner = dynamic(
  () => import("@/components/cookie-banner").then((m) => m.CookieBanner),
  { ssr: false },
);

export function CookieBannerWrapper() {
  return <CookieBanner />;
}
