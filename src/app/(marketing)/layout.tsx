import type { Metadata } from "next";
import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";
import { CookieBannerWrapper } from "@/components/cookie-banner-wrapper";

export const metadata: Metadata = {
  title: "Contester vos amendes et protéger votre permis",
};

export default function MarketingLayout({
  children,
}: LayoutProps<"/">) {
  return (
    <>
      <SiteHeader />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      <CookieBannerWrapper />
    </>
  );
}
