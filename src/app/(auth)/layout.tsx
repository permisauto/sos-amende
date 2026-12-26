import type { ReactNode } from "react";
import type { Metadata } from "next";

// Pages d'authentification : jamais indexées.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4 py-12">
      {children}
    </div>
  );
}
