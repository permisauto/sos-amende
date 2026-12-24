import { prisma } from "@/lib/prisma";
import {
  detecterFailles,
  scoreFaille,
  type ExtractedData,
  type RegleDetection,
} from "@/lib/moteur";
import { z } from "zod";
import { detecterProcedure } from "@/lib/procedure";
import { consommerCreneau } from "@/lib/rate-limit";
import {
  faillesDepuisReponses,
  QUESTIONS_CIBLEES,
  normaliserQuestionsDynamiques,
} from "@/lib/questions";
import { contexteEtalonnage } from "@/lib/etalonnage";

/**
 * Score en direct : réplique le pipeline d'analyse réelle pour refléter
 * fidèlement le score du questionnaire. Aucune donnée stockée.
 */

export const maxDuration = 10;

const schema = z.object({
  type: z.enum(["AMENDE", "SUSPENSION"]),
  data: z.record(z.string(), z.unknown()),
  pvTexte: z.string().optional(),
});

export async function POST(req: Request) {
  // Rate-limit IP : 30 appels / 15 min (même que /api/paiement/virement/preuve).
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "inconnue";
  const restants = await consommerCreneau(`score-direct:${ip}`, 30, 15 * 60 * 1000);
  if (restants === 0) {
    return Response.json(
      { error: "Trop d'appels récents, réessayez dans quelques minutes." },
      { status: 429 },
    );
  }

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
    // 1. Dériver voieProcedure depuis le texte (comme l'analyse réelle)
    const detection = detecterProcedure({ montant: undefined, texte: pvTexte ?? undefined });
    const voie = detection.voie;
    const dataEnrichi = { ...data };
    if (voie && voie !== "INCONNU") {
      (dataEnrichi as Record<string, unknown>).voieProcedure = voie;
    }

    // 2. Charger les failles ACTIVE
    const failles = await prisma.failleJuridique.findMany({
      where: { statut: "ACTIVE", typeInfraction: type },
      select: {
        id: true,
        titreFaille: true,
        articleLoi: true,
        reglesDetection: true,
        questionsDynamiques: true,
        force: true,
      },
    });

    // 3. Détection par règles (texteContient, reponseVrai, etc.)
    const candidatsRegles = detecterFailles(
      dataEnrichi as ExtractedData,
      pvTexte ?? null,
      failles.map((f) => ({ id: f.id, reglesDetection: f.reglesDetection as RegleDetection[], force: f.force })),
    );

    // 4. Détection par cases cochées (faillesDepuisReponses)
    const idsDisponibles = failles.map((f) => f.id);
    const champsBooleensStatiques = QUESTIONS_CIBLEES
      .filter((q) => q.typeChamp === "case" || q.typeChamp === undefined)
      .map((q) => q.champ);
    // Questions dynamiques de type BOOLEAN (questionsDynamiques des failles).
    const champsBooleensDynamiques = new Set<string>();
    for (const f of failles) {
      for (const q of normaliserQuestionsDynamiques(f.questionsDynamiques)) {
        if (q.type === "BOOLEAN") champsBooleensDynamiques.add(q.id);
      }
    }
    const champsBooleens = [
      ...champsBooleensStatiques,
      ...champsBooleensDynamiques,
    ];
    const candidatsReponses = await faillesDepuisReponses(
      data as Record<string, unknown>,
      idsDisponibles,
      type as "AMENDE" | "SUSPENSION",
      champsBooleens,
    );

    // 5. Union des deux listes
    const tousIds = new Set([...candidatsRegles, ...candidatsReponses]);
    const toutesFailles = failles.filter((f) => tousIds.has(f.id));

    // 6. Score sur chaque candidat
    const resultats: {
      id: string;
      titreFaille: string;
      articleLoi: string;
      score: number;
    }[] = [];

    // Contexte étalonnage (best-effort) : pour la faille « certificat expiré ».
    const etal = await contexteEtalonnage(dataEnrichi as ExtractedData);

    for (const faille of toutesFailles) {
      const s = scoreFaille(
        { id: faille.id, reglesDetection: faille.reglesDetection as RegleDetection[], force: faille.force },
        dataEnrichi as ExtractedData,
        pvTexte ?? null,
        { dateExpirationEtalonnage: etal.dateExpiration },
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