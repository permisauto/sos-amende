import type { Metadata } from "next";
import { PaiementPublicClient } from "./paiement-client";
import {
  libelleMontant,
  PRIX_AMENDE,
  PRIX_CONTENTIEUX,
  PRIX_FPS_RAPO,
} from "@/lib/tarifs";

type NaturePaiement = "AMENDE" | "CONTENTIEUX" | "FPS";

function libellePrix(type: string, nature?: string): string {
  if (type === "SUSPENSION") return libelleMontant("SUSPENSION");
  const n = nature as NaturePaiement | undefined;
  if (n === "CONTENTIEUX") return `${PRIX_CONTENTIEUX} € / contentieux`;
  if (n === "FPS") return `${PRIX_FPS_RAPO} € / FPS`;
  return `${PRIX_AMENDE} € / amende`;
}

export const metadata: Metadata = {
  title: "Paiement — finaliser votre dossier",
  robots: { index: false, follow: false },
};

export default async function PaiementPublicPage(props: {
  searchParams: Promise<{ type?: string; nature?: string; offre?: string }>;
}) {
  const sp = await props.searchParams;
  const type = sp.type === "SUSPENSION" ? "SUSPENSION" : "AMENDE";
  const nature = sp.nature ?? undefined;
  const titre = type === "AMENDE"
    ? `${libellePrix(type, nature)}`
    : `${libelleMontant("SUSPENSION")} / suspension & invalidation`;
  return (
    <div className="mx-auto max-w-2xl px-6 py-12">
      <h1 className="text-2xl font-bold">Paiement — {titre}</h1>
      <p className="mt-2 text-sm text-zinc-600">
        Renseignez vos informations personnelles pour obtenir le RIB et effectuer votre virement. Le scan et le scoring étaient gratuits.
        {type === "SUSPENSION" ? (
          <> Offre Suspension &amp; Invalidation : requête au fond, référé-suspension (art. L. 521-1 CJA) et bordereau des pièces inclus.</>
        ) : null}
      </p>
      <div className="mt-8">
        <PaiementPublicClient initialType={type} initialNature={nature} />
      </div>
    </div>
  );
}
