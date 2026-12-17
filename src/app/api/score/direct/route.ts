import { prisma } from "@/lib/prisma";
import { scoreFaille } from "@/lib/moteur";
import type { RegleDetection, ExtractedData } from "@/lib/moteur";
import { z } from "zod";

/**
 * Score en direct : appelé par le formulaire d'analyse à chaque changement.
 * Prend les données du formulaire + le texte OCR, retourne le score global
 * et la liste des failles candidates avec leur score individuel.
 * Aucune donnée stockée. Rate-limit IP 60 appels / minute.
 */

export const maxDuration = 10;

const schema = z.object({
  type: z.enum(["AMENDE", "SUSPENSION"]),
  data: z.record(z.unknown()),
  pvTexte: z.string().optional(),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Corps JSON invalide" }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Données invalides" }, { status: 400 });
  }

  const { type, data, pvTexte } = parsed.data;

  try {
    const failles = await prisma.failleJuridique.findMany({
      where: { statut: "ACTIVE", typeInfraction: type },
      select: { id: true, titreFaille: true, articleLoi: true, reglesDetection: true },
    });

    const resultats: {
      id: string;
      titreFaille: string;
      articleLoi: string;
      score: number;
    }[] = [];

    for (const faille of failles) {
      const s = scoreFaille(
        {
          id: faille.id,
          reglesDetection: faille.reglesDetection as RegleDetection[],
        },
        data as ExtractedData,
        pvTexte ?? null,
      );
      if (s) {
        resultats.push({
          id: faille.id,
          titreFaille: faille.titreFaille,
          articleLoi: faille.articleLoi,
          score: s.score,
        });
      }
    }

    resultats.sort((a, b) => b.score - a.score);
    const scoreGlobal = resultats.length > 0 ? resultats[0].score : 0;

    return Response.json({ scoreGlobal, resultats });
  } catch (e) {
    console.error("score/direct: erreur", e);
    return Response.json({ error: "Erreur serveur" }, { status: 500 });
  }
}