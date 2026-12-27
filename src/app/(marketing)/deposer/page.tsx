import type { Metadata } from "next";
import { DeposerClient } from "./deposer-client";

export const metadata: Metadata = {
  title: "Déposer votre dossier — analyse gratuite",
  description:
    "Déposez votre avis de contravention ou décision de suspension de permis. Analyse gratuite des motifs de contestation, lettre de recours générée en quelques minutes.",
};

export default async function DeposerPage(props: { searchParams: Promise<{ type?: string; nature?: string }> }) {
  const sp = await props.searchParams;
  const type = sp.type === "SUSPENSION" ? "SUSPENSION" : "AMENDE";
  const nature = typeof sp.nature === "string" ? sp.nature : null;
  const titre =
    nature === "FPS"
      ? "votre avis de forfait de post-stationnement"
      : nature === "CONTENTIEUX"
        ? "votre avis de contentieux contraventionnel"
        : type === "SUSPENSION"
          ? "votre décision de suspension"
          : "votre avis de contravention";
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <h1 className="text-3xl font-bold">Déposer {titre}</h1>
      <p className="mt-2 text-sm text-zinc-600">
        Aucun email demandé à cette étape. Téléversez votre document, renseignez les infos utiles, lancez le scan : le scoring détecte les failles et affiche l&apos;indice de corroboration des motifs. Vous ne payez qu&apos;ensuite.
      </p>
      <div className="mt-8">
        <DeposerClient initialType={type} defaultNature={nature} />
      </div>
    </div>
  );
}
