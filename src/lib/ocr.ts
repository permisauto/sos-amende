import type { CategorieDocument, ExtractedData } from "@/lib/moteur";
import {
  aplatirDocV2,
  docTypePourCategorie,
  parserDocV2,
  reconnaitreNatureInfraction,
  reconnaitreNatureMesure,
} from "@/lib/doc-v2";
import { enregistrerAppelGemini, quotaGeminiRestant } from "@/lib/gemini-quota";
import { ecrireCacheOcr, hashBuffer, lireCacheOcr } from "@/lib/ocr-cache";

export type OcrResult = {
  texte: string;
  confiance?: number;
  /** Champs structurés éventuels (Gemini les extrait nativement) — sinon,
   * normaliserPv(texte) s'applique en secours. */
  extrait?: Partial<ExtractedData>;
  /** Usage Gemini (tokens) — télémétrie FinOps, jamais exposé au client. */
  usage?: { promptTokens: number; candidatesTokens: number };
};

export type OcrProvider = "google-vision" | "mistral-ocr" | "gemini-flash" | "tesseract" | "mock" | "aucun";

export function getOcrProvider(): OcrProvider {
  const raw = (process.env.OCR_PROVIDER ?? "").toLowerCase();
  if (raw === "google-vision") {
    return process.env.GOOGLE_VISION_KEY ? "google-vision" : "aucun";
  }
  if (raw === "mistral-ocr") {
    // Mistral AI (hébergement UE) — alternative RGPD à Google Vision.
    return process.env.MISTRAL_API_KEY ? "mistral-ocr" : "aucun";
  }
  if (raw === "gemini-flash") {
    // Google Gemini Flash — niveau gratuit généreux (AI Studio), OCR d'image
    // (jpeg/png/webp) très rapide. Nécessite une clé API Google AI.
    return process.env.GEMINI_API_KEY ? "gemini-flash" : "aucun";
  }
  if (raw === "tesseract") return "tesseract";
  if (raw === "mock") return "mock";
  return "aucun";
}

/**
 * OCR de l'avis de contravention. Le résultat n'est JAMAIS envoyé tel quel :
 * il pré-remplit le formulaire d'analyse soumis par un humain (garde-fou
 * human-in-the-loop). Sans provider configuré, renvoie null.
 *
 * PDF : la couche texte est lue **en local** (pdfjs-dist standard, sans
 * canvas) pour TOUS les providers — un PDF à texte ne dépend d'aucune API.
 * Sans couche texte (scan), seul Gemini lit le PDF entier via sa Files API.
 *
 * Garde-fous temporalité : un OCR qui pend ne doit JAMAIS faire échouer le
 * dépôt du dossier — watchdog global (`OCR_TIMEOUT_MS`) + délai par requête
 * HTTP (`OCR_HTTP_TIMEOUT_MS`), voir `createDossier` (dossier créé avant OCR).
 */
const OCR_TIMEOUT_MS_DEFAUT = 20_000;
const OCR_HTTP_TIMEOUT_MS_DEFAUT = 10_000;

function delaiOcr(env: string | undefined, defaut: number): number {
  return env && /^\d+$/.test(env) ? Number(env) : defaut;
}

/** Délai global d'un cycle OCR (API, lecture locale du PDF, tesseract) : passé, on rend
 * null et le client saisit à la main — jamais d'exception, jamais de hang.
 *
 * `nomFichier` ne sert qu'au provider mock (dev/E2E) : il choisit le document
 * simulé (« arrete-… » → arrêté 3F, « 48si… » → lettre 48SI, « retention-… »
 * → notification de rétention, « 48n-… » → lettre 48N, « annulation-… » →
 * ordonnance de justice, sinon le PV d'amende de référence). Seul « arrete »
 * ouvre la voie 3F : « decision » reste sur le PV par défaut pour ne pas
 * basculer `suspension.spec.ts`. */
/** Télémétrie FinOps anonymisée : cache hit/miss, modèle, octets, tokens,
 * latence — jamais de PII (pas de plaque, nom, n° d'avis). */
function logFinOps(opts: {
  cache: "hit" | "miss";
  provider: OcrProvider;
  bytesIn: number;
  latenceMs: number;
  tokensIn?: number;
  tokensOut?: number;
}): void {
  console.log(
    JSON.stringify({
      evt: "ocr:finops",
      cache: opts.cache,
      provider: opts.provider,
      modele:
        opts.provider === "gemini-flash"
          ? (process.env.GEMINI_MODEL ?? "gemini-3.6-flash")
          : null,
      bytes_in: opts.bytesIn,
      latence_ms: opts.latenceMs,
      tokens_in: opts.tokensIn ?? null,
      tokens_out: opts.tokensOut ?? null,
    }),
  );
}

export async function extrairePv(
  buffer: Buffer,
  nomFichier?: string,
): Promise<OcrResult | null> {
  const provider = getOcrProvider();
  if (provider === "mock") return mockOcr(nomFichier);
  if (provider === "aucun") return null;

  // Cache FinOps : un même document ré-uploadé récemment est servi sans
  // rappeler l'OCR (0 €). Empreinte SHA-256 du buffer, jamais de PII.
  const hash = hashBuffer(buffer);
  const enCache = lireCacheOcr(hash);
  if (enCache) {
    logFinOps({ cache: "hit", provider, bytesIn: buffer.length, latenceMs: 0 });
    return enCache;
  }

  const debut = Date.now();
  const delai = delaiOcr(process.env.OCR_TIMEOUT_MS, OCR_TIMEOUT_MS_DEFAUT);
  let minuteur: ReturnType<typeof setTimeout> | undefined;
  try {
    const resultat = await Promise.race([
      extrairePvSelonFormat(buffer, provider),
      new Promise<null>((resolve) => {
        minuteur = setTimeout(() => {
          console.error(
            JSON.stringify({ evt: "ocr:timeout", provider, ms: delai }),
          );
          resolve(null);
        }, delai);
      }),
    ]);
    if (resultat?.texte) {
      ecrireCacheOcr(hash, resultat);
      logFinOps({
        cache: "miss",
        provider,
        bytesIn: buffer.length,
        latenceMs: Date.now() - debut,
        tokensIn: resultat.usage?.promptTokens,
        tokensOut: resultat.usage?.candidatesTokens,
      });
    }
    return resultat;
  } finally {
    clearTimeout(minuteur);
  }
}

async function extrairePvSelonFormat(
  buffer: Buffer,
  provider: OcrProvider,
): Promise<OcrResult | null> {
  if (detecterMime(buffer) === "application/pdf") {
    return lirePdfAvecProvider(buffer, provider);
  }

  if (provider === "gemini-flash") return geminiFlashOcr(buffer);
  if (provider === "google-vision") return googleVisionOcr(buffer);
  if (provider === "mistral-ocr") return mistralOcr(buffer);
  if (provider === "tesseract") return tesseractOcr(buffer);
  return null;
}

/**
 * `fetch` borné (`AbortSignal.timeout`) : une API qui ne répond pas est
 * coupée après `OCR_HTTP_TIMEOUT_MS` au lieu de faire attendre la server
 * action jusqu'au kill plateforme. L'expiration est convertie en
 * `ErreurHttp(504)` — transitoire, donc gérée par le retry existant.
 */
function fetchOcr(url: string, init: RequestInit = {}): Promise<Response> {
  const delai = delaiOcr(
    process.env.OCR_HTTP_TIMEOUT_MS,
    OCR_HTTP_TIMEOUT_MS_DEFAUT,
  );
  return (async () => {
    try {
      return await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(delai),
      });
    } catch (err) {
      const nom = err instanceof Error ? err.name : "";
      if (nom === "TimeoutError" || nom === "AbortError") {
        throw new ErreurHttp(504, `délai OCR dépassé (${delai} ms)`);
      }
      throw err;
    }
  })();
}

/** Seuil sous lequel on considère qu'un PDF n'a pas de couche texte exploitable. */
const SEUIL_TEXTE_PDF = 10; // mots

/**
 * Extrait le texte natif d'un PDF via `pdf2json` — porte un portage de PDF.JS
 * vers Node **pure, sans worker, sans canvas, sans WebCrypto navigateur**.
 * C'est le choix retenu après l'échec en serverless de `pdf-parse`/`pdfjs-dist`
 * (DOMMatrix → pdf.worker.mjs introuvable → crypto.toHex introuvable) : chacune
 * de ces briques est un prérequis « navigateur » absent d'une runtime Node.
 *
 * `getRawTextContent()` recompose le texte page par page. Un PDF scanné (aucun
 * texte) renvoie une chaîne quasi vide → l'appelant bascule alors sur Gemini
 * (Files API) ou la saisie manuelle.
 */
async function extraireTextePdfLocal(buffer: Buffer): Promise<string | null> {
  try {
    const mod = await import("pdf2json");
    const PDFParser = (mod.default ?? mod.PDFParser) as new (
      context?: unknown,
      needRawText?: boolean,
    ) => unknown;
    const parser = new PDFParser(null, true) as {
      on: (ev: string, cb: (d?: unknown) => void) => void;
      getRawTextContent: () => string;
      parseBuffer: (buf: Uint8Array, verbosity?: number) => void;
    };
    const texte = await new Promise<string>((resolve, reject) => {
      parser.on("pdfParser_dataError", (err) => {
        const brut = err as
          | Error
          | { parserError?: Error }
          | null
          | undefined;
        const e = brut instanceof Error
          ? brut
          : brut && "parserError" in brut && brut.parserError
            ? brut.parserError
            : new Error("erreur pdf2json");
        reject(e);
      });
      parser.on("pdfParser_dataReady", () => {
        try {
          resolve(parser.getRawTextContent() || "");
        } catch (e) {
          reject(e instanceof Error ? e : new Error(String(e)));
        }
      });
      parser.parseBuffer(new Uint8Array(buffer), 0);
    });
    return texte.replace(/\s+/g, " ").trim() || null;
  } catch (err) {
    console.error(
      "[ocr:pdf] lecture texte locale impossible :",
      err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    );
    return null;
  }
}

/**
 * Lit un PDF pour le provider configuré : d'abord la couche texte **en local
 * via pdfjs-dist standard (sans canvas)** — gratuit, immédiat, tous providers.
 * Sans couche texte exploitable (scan), Gemini reçoit le PDF entier (Files
 * API), les autres providers ne peuvent rien extraire d'image et rendent null.
 *
 * Jamais d'exception propagée : un PDF illisible laisse le client saisir à la
 * main et est journalisé.
 */
async function lirePdfAvecProvider(
  buffer: Buffer,
  provider: OcrProvider,
): Promise<OcrResult | null> {
  const debut = Date.now();

  const texteLocal = await extraireTextePdfLocal(buffer);
  const mots = texteLocal ? texteLocal.split(/\s+/).length : 0;
  if (texteLocal && mots >= SEUIL_TEXTE_PDF) {
    console.log(
      JSON.stringify({ evt: "ocr:pdf", couche: "texte", provider, mots, ms: Date.now() - debut }),
    );
    return { texte: texteLocal };
  }

  // Pas de couche texte exploitable (scan) : seul Gemini sait lire un PDF
  // entier via sa Files API. Les providers image (Vision/Mistral/tesseract)
  // ne traitent que des images — un PDF scanné versé sans Gemini retombe sur
  // la saisie manuelle (déjà le flux historique).
  if (provider === "gemini-flash") {
    const res = await geminiFlashOcr(buffer);
    console.log(
      JSON.stringify({ evt: "ocr:pdf", couche: "gemini", provider, mots, ok: Boolean(res), ms: Date.now() - debut }),
    );
    return res;
  }

  console.error(
    `[ocr:pdf] PDF sans couche texte (${mots} mot(s)) — provider ${provider} ne lit pas les PDF scannés`,
  );
  return null;
}

/**
 * Erreur HTTP portant son statut, pour distinguer un échec transitoire
 * (503 « high demand » de Gemini, 429 quota, 502/504 réseau) d'une erreur
 * permanente (400 requête invalide, 401/403 clé).
 */
class ErreurHttp extends Error {
  constructor(
    readonly status: number,
    readonly detail: string,
  ) {
    super(`HTTP ${status}`);
    this.name = "ErreurHttp";
  }
}

/** Statuts qu'on retente : surcharge amont, quota, réseau. */
const STATUTS_TRANSITOIRES = new Set([408, 425, 429, 500, 502, 503, 504]);

export function estTransitoire(status: number): boolean {
  return STATUTS_TRANSITOIRES.has(status);
}

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Réessaie un appel sur échec transitoire, avec backoff exponentiel.
 * Google renvoie couramment « 503 … high demand, temporary » sur le modèle
 * Flash : sans nouvelle tentative, un upload client se retrouve sans OCR
 * pré-rempli alors que le service était juste saturé à l'instant T.
 */
async function avecRetry<T>(
  op: (essai: number) => Promise<T>,
  tentatives = 3,
): Promise<T> {
  let dernier: unknown;
  for (let essai = 1; essai <= tentatives; essai++) {
    try {
      return await op(essai);
    } catch (err) {
      dernier = err;
      if (!(err instanceof ErreurHttp) || !estTransitoire(err.status)) break;
      if (essai === tentatives) break;
      const pause = 400 * 2 ** (essai - 1); // 400 ms puis 800 ms
      console.error(
        `[ocr] échec transitoire HTTP ${err.status} — nouvelle tentative ${essai + 1}/${tentatives} dans ${pause} ms`,
      );
      await attendre(pause);
    }
  }
  throw dernier;
}

/** Détection du MIME par magie-bytes (Gemini exige le bon type inline_data). */
function detecterMime(buffer: Buffer): string {
  if (buffer[0] === 0xff && buffer[1] === 0xd8) return "image/jpeg";
  if (buffer[0] === 0x89 && buffer[1] === 0x50) return "image/png";
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (buffer.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
  return "application/octet-stream";
}

/**
 * OCR Google Gemini Flash (generativelanguage.googleapis.com) — niveau
 * gratuit généreux via AI Studio, OCR ultra-rapide, aucune donnée stockée
 * par l'app. Modèle par défaut gemini-3.6-flash (surchargé par GEMINI_MODEL).
 * Images (jpeg/png/webp) : envoyées en inline_data. PDF : téléversé via la
 * Gemini Files API (limite 20 Mo) puis lu via file_data avant suppression.
 * Demande à Gemini un JSON : le texte brut (conservé tel quel) PLUS les
 * champs structurés (numéro PV, plaque, dates…), pré-remplissage bien plus
 * fiable que les regex de normaliserPv — la saisie humaine reste obligatoire.
 */
/**
 * Point d'entrée Gemini : réessaie les échecs transitoires (503 « high
 * demand », 429 quota, 502/504) puis abandonne en renvoyant null — jamais
 * d'exception : un OCR en échec laisse le client saisir à la main.
 */
async function geminiFlashOcr(buffer: Buffer): Promise<OcrResult | null> {
  // Garde-fou quota Gemini : quand le palier gratuit est épuisé, on ne tente
  // pas l'appel (qui échouerait en 429) et on retombe sur le repli local
  // tesseract — le client n'est jamais bloqué, le document est toujours lu.
  if ((await quotaGeminiRestant()) <= 0) {
    console.error("[ocr:gemini] quota journalier épuisé — repli tesseract");
    return tesseractOcr(buffer);
  }
  try {
    return await avecRetry(() => geminiFlashOcrUnEssai(buffer));
  } catch (err) {
    console.error(
      "[ocr:gemini] échec final :",
      err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    );
    return null;
  }
}

async function geminiFlashOcrUnEssai(buffer: Buffer): Promise<OcrResult | null> {
  try {
    const model = process.env.GEMINI_MODEL ?? "gemini-3.6-flash";
    const mime = detecterMime(buffer);
    if (mime === "application/octet-stream") return null;

    let parts: unknown[];
    if (mime === "application/pdf") {
      const fileUri = await geminiUploadFile(buffer, mime);
      if (!fileUri) {
        console.error("[ocr:gemini] échec téléversement PDF (Files API)");
        return null;
      }
      parts = [
        { file_data: { file_uri: fileUri, mime_type: mime } },
        { text: PROMPT_EXTRACTION_JSON },
      ];
    } else {
      parts = [
        { inline_data: { mime_type: mime, data: buffer.toString("base64") } },
        { text: PROMPT_EXTRACTION_JSON },
      ];
    }

    // Chaque appel generateContent consomme le quota Gemini gratuit : on le
    // compte (best-effort, jamais bloquant) pour ne jamais dépasser le plafond.
    await enregistrerAppelGemini();
    const res = await fetchOcr(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": process.env.GEMINI_API_KEY ?? "",
        },
        cache: "no-store",
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: {
            response_mime_type: "application/json",
            response_schema: SCHEMA_REPONSE_OCR,
          },
        }),
      },
    );
    if (!res.ok) {
      const detail = await res.text();
      console.error("[ocr:gemini] generateContent HTTP", res.status, detail);
      if (estTransitoire(res.status)) throw new ErreurHttp(res.status, detail);
      return null;
    }

    const body = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
    };
    const brut = (body.candidates?.[0]?.content?.parts ?? [])
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!brut) {
      console.error("[ocr:gemini] réponse sans texte", JSON.stringify(body).slice(0, 300));
      return null;
    }

    const parse = parseJsonBorne(brut);
    if (!parse) {
      console.error("[ocr:gemini] JSON illisible", brut.slice(0, 300));
      return null;
    }
    const usage =
      body.usageMetadata?.promptTokenCount !== undefined ||
      body.usageMetadata?.candidatesTokenCount !== undefined
        ? {
            promptTokens: body.usageMetadata?.promptTokenCount ?? 0,
            candidatesTokens: body.usageMetadata?.candidatesTokenCount ?? 0,
          }
        : undefined;
    const texte = typeof parse.texte === "string" && parse.texte.trim() ? parse.texte.trim() : brut;
    // Contrat v2 (4 sections) : parser tolérant + miroir clés plates. Les
    // champs hors contrat (prefecture, motif, radar, télépaiement…) sont
    // comblés par les regex de `fusionnerPrefill` sur `texte` — plus aucune
    // clé plate n'est lue ici : le prompt est la source unique du structuré.
    const docV2 = parserDocV2(parse);
    if (!docV2) return { texte, ...(usage ? { usage } : {}) };
    const extrait = aplatirDocV2(docV2);
    // Repli déterministe (LOT A4) : si Gemini n'a pas renseigné une nature
    // (ou a renvoyé une valeur hors liste déjà écartée par le parser), on la
    // reconstruit par mots-clés sur le texte brut. Jamais de valeur inventée.
    if (!extrait.natureInfraction) {
      const n = reconnaitreNatureInfraction(texte);
      if (n) extrait.natureInfraction = n;
    }
    if (!extrait.natureMesure) {
      const n = reconnaitreNatureMesure(texte);
      if (n) extrait.natureMesure = n;
    }
    return { texte, extrait, ...(usage ? { usage } : {}) };
  } catch (err) {
    // Les échecs transitoires doivent remonter à avecRetry : c'est exactement
    // le cas à réessayer (503 « high demand »). Les autres renvoient null.
    if (err instanceof ErreurHttp) throw err;
    console.error("[ocr:gemini] échec :", err instanceof Error ? `${err.name}: ${err.message}` : String(err));
    return null;
  }
}

/** Extraction d'objets JSON, tolérante au format (blocs ```json, fioritures). */
function parseJsonBorne(brut: string): Record<string, unknown> | null {
  try {
    return JSON.parse(brut);
  } catch {
    const bloc = brut.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
    if (bloc) {
      try {
        return JSON.parse(bloc.trim());
      } catch {
        return null;
      }
    }
    return null;
  }
}

const PROMPT_EXTRACTION_JSON = `Lis ce document (avis de contravention, arrêté préfectoral, lettre 48, décision de justice…) et réponds UNIQUEMENT par un objet JSON valide : ni commentaire, ni balisage Markdown.

Règles impératives :
- chaque valeur absente ou illisible = null (jamais "", "inconnu" ou "N/A") ;
- "texte" : le texte brut intégral du document, lettre par lettre, sans reformuler ni résumer ;
- "categorie" : une seule valeur parmi AMENDE_ANTAI, RETENTION_TERRAIN, SUSPENSION_PREFECTORALE, INVALIDATION_48SI, PERTE_POINTS_48, ANNULATION_JUDICIAIRE, INCONNU ;
- "classification" : {"nature_infraction", "nature_mesure"} — nature_infraction = une seule valeur parmi STATIONNEMENT, EXCES_VITESSE, FEU_ROUGE_STOP, TELEPHONE_CEINTURE_COMPORTEMENT, DOCUMENTS_CONTROLE_TECHNIQUE, FPS, AUTRE ; nature_mesure = une seule valeur parmi SUSPENSION_PREFECTORALE, INVALIDATION_48SI, RETENTION, ANNULATION_JUDICIAIRE, PERTE_POINTS, AUTRE.
- dates au format AAAA-MM-JJ, heure au format HH:MM, montants en euros décimaux (ex : 135.0) ;
- "nom" en MAJUSCULES, "prenom" tel qu'imprimé ;
- tout champ technique (préfecture, motif, radar, télépaiement, clé, dates de signature/stage/vérification) n'est renseigné qu'auprès d'un libellé explicite du document ; hors libellé = null (jamais de valeur déduite).

Objet attendu :
{
  "texte": "…",
  "categorie": "…",
  "statut_import": {
    "identifiant_document": null,
    "numero_neph_dossier": null,
    "date_emission_officielle": null,
    "date_notification_mentionnee": null,
    "prefecture_emettrice": null,
    "numero_telepaiement": null,
    "cle_telepaiement": null,
    "date_signature": null,
    "heure_signature": null
  },
  "profil_client": {
    "nom": null,
    "prenom": null,
    "adresse_postale_brute": null
  },
  "faits_et_infraction": {
    "date_faits": null,
    "heure_faits": null,
    "lieu_exact": null,
    "nature_infraction_libelle": null,
    "immatriculation_vehicule": null,
    "motif_suspension": null,
    "type_radar": null,
    "numero_radar": null,
    "date_verification_cinemometre": null,
    "date_stage": null
  },
  "impact_et_sanctions_financieres": {
    "montant_amende_euros": null,
    "retrait_points_encouru": null,
    "solde_points_apres_infraction": null,
    "duree_retrait_permis_mois": null,
    "mesure_technique": {
      "chiffre_mesure": null,
      "unite": null,
      "chiffre_retenu": null
    }
  },
  "classification": {
    "nature_infraction": null,
    "nature_mesure": null
  }
}
(unités de mesure autorisées : "mg/L", "g/L", "km/h")`;

/**
 * Schéma de sortie imposé à Gemini (`response_schema`) : borne la réponse aux
 * champs utiles du contrat `DocV2` et réduit les tokens de sortie (pas de
 * texte libre ni de fioritures). Reflète strictement le prompt ci-dessus.
 */
const SCHEMA_REPONSE_OCR = {
  type: "OBJECT",
  properties: {
    texte: { type: "STRING" },
    categorie: { type: "STRING" },
    statut_import: {
      type: "OBJECT",
      properties: {
        identifiant_document: { type: "STRING", nullable: true },
        numero_neph_dossier: { type: "STRING", nullable: true },
        date_emission_officielle: { type: "STRING", nullable: true },
        date_notification_mentionnee: { type: "STRING", nullable: true },
        prefecture_emettrice: { type: "STRING", nullable: true },
        numero_telepaiement: { type: "STRING", nullable: true },
        cle_telepaiement: { type: "STRING", nullable: true },
        date_signature: { type: "STRING", nullable: true },
        heure_signature: { type: "STRING", nullable: true },
      },
    },
    profil_client: {
      type: "OBJECT",
      properties: {
        nom: { type: "STRING", nullable: true },
        prenom: { type: "STRING", nullable: true },
        adresse_postale_brute: { type: "STRING", nullable: true },
      },
    },
    faits_et_infraction: {
      type: "OBJECT",
      properties: {
        date_faits: { type: "STRING", nullable: true },
        heure_faits: { type: "STRING", nullable: true },
        lieu_exact: { type: "STRING", nullable: true },
        nature_infraction_libelle: { type: "STRING", nullable: true },
        immatriculation_vehicule: { type: "STRING", nullable: true },
        motif_suspension: { type: "STRING", nullable: true },
        type_radar: { type: "STRING", nullable: true },
        numero_radar: { type: "STRING", nullable: true },
        date_verification_cinemometre: { type: "STRING", nullable: true },
        date_stage: { type: "STRING", nullable: true },
      },
    },
    impact_et_sanctions_financieres: {
      type: "OBJECT",
      properties: {
        montant_amende_euros: { type: "NUMBER", nullable: true },
        retrait_points_encouru: { type: "NUMBER", nullable: true },
        solde_points_apres_infraction: { type: "NUMBER", nullable: true },
        duree_retrait_permis_mois: { type: "NUMBER", nullable: true },
        mesure_technique: {
          type: "OBJECT",
          properties: {
            chiffre_mesure: { type: "NUMBER", nullable: true },
            unite: { type: "STRING", nullable: true },
            chiffre_retenu: { type: "NUMBER", nullable: true },
          },
        },
      },
    },
    classification: {
      type: "OBJECT",
      properties: {
        nature_infraction: { type: "STRING", nullable: true },
        nature_mesure: { type: "STRING", nullable: true },
      },
    },
  },
};

/**
 * Téléverse un fichier (PDF) sur la Gemini Files API et renvoie son URI.
 * Réf. : https://ai.google.dev/api/files. Deux requêtes : start (resumable)
 * puis upload+finalize.
 */
async function geminiUploadFile(buffer: Buffer, mime: string): Promise<string | null> {
  const key = process.env.GEMINI_API_KEY ?? "";
  // Étape 1 — start : ouvre une session de téléversement, récupère l'URL dédiée.
  const start = await fetchOcr(`https://generativelanguage.googleapis.com/upload/v1beta/files?key=${key}`, {
    method: "POST",
    headers: {
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-File-Size": String(buffer.byteLength),
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      file: { display_name: `pv-${Date.now()}.pdf`, mime_type: mime },
    }),
  });
  if (!start.ok) {
    const detail = await start.text();
    console.error("[ocr:gemini] upload start HTTP", start.status, detail);
    if (estTransitoire(start.status)) throw new ErreurHttp(start.status, detail);
    return null;
  }
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!uploadUrl) {
    console.error("[ocr:gemini] upload start sans x-goog-upload-url");
    return null;
  }

  // Étape 2 — upload + finalize : pousse les octets du fichier.
  const upload = await fetchOcr(uploadUrl, {
    method: "PUT",
    headers: {
      "X-Goog-Upload-Command": "upload, finalize",
      "X-Goog-Upload-Offset": "0",
      "Content-Length": String(buffer.byteLength),
    },
    body: Buffer.from(buffer),
  });
  if (!upload.ok) {
    const detail = await upload.text();
    console.error("[ocr:gemini] upload push HTTP", upload.status, detail);
    if (estTransitoire(upload.status)) throw new ErreurHttp(upload.status, detail);
    return null;
  }
  const meta = (await upload.json()) as { file?: { uri?: string } };
  if (!meta.file?.uri) {
    console.error("[ocr:gemini] upload push sans file.uri", JSON.stringify(meta).slice(0, 300));
    return null;
  }
  return meta.file.uri;
}

/**
 * OCR Google Cloud Vision (`images:annotate`).
 *
 * ⚠ N'accepte des images **que** en `image.content` (base64) : un PDF doit
 * passer par `files:asyncBatchAnnotate` + Cloud Storage — c'est pourquoi les
 * PDF sont détournés vers `lirePdfAvecProvider` avant tout appel ici.
 *
 * Deux pièges traités :
 *  - Google renvoie souvent HTTP 200 avec une erreur **dans** le corps
 *    (`responses[0].error`) : `res.ok` est vrai, il faut lire le corps ;
 *  - l'ancienne version renvoyait `null` sans rien journaliser, rendant
 *    tout échec totalement invisible en production. Chaque refus est loggé.
 */
async function googleVisionOcr(buffer: Buffer): Promise<OcrResult | null> {
  try {
    return await avecRetry(() => googleVisionOcrUnEssai(buffer));
  } catch (err) {
    console.error(
      "[ocr:vision] échec final :",
      err instanceof Error ? `${err.name}: ${err.message}` : String(err),
    );
    return null;
  }
}

async function googleVisionOcrUnEssai(buffer: Buffer): Promise<OcrResult | null> {
  const mime = detecterMime(buffer);
  if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp") {
    // Garde-fou : jamais de requête invalide envoyée (et jamais de PDF ici).
    console.error(`[ocr:vision] format refusé (mime=${mime}) — requête non envoyée`);
    return null;
  }

  const res = await fetchOcr(`https://vision.googleapis.com/v1/images:annotate?key=${process.env.GOOGLE_VISION_KEY}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    cache: "no-store",
    body: JSON.stringify({
      requests: [
        {
          image: { content: buffer.toString("base64") },
          // DOCUMENT_TEXT_DETECTION : optimisé pour les documents denses
          // (un avis de contravention) ; TEXT_DETECTION renvoie moins bien.
          features: [{ type: "DOCUMENT_TEXT_DETECTION" }],
        },
      ],
    }),
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    console.error(`[ocr:vision] HTTP ${res.status}`, detail.slice(0, 300));
    if (estTransitoire(res.status)) throw new ErreurHttp(res.status, detail);
    return null;
  }

  const body = (await res.json().catch(() => null)) as {
    responses?: { error?: { code?: number; message?: string }; fullTextAnnotation?: { text?: string }; textAnnotations?: { description?: string }[] }[];
  } | null;
  const rep = body?.responses?.[0];
  if (rep?.error) {
    const code = rep.error.code ?? 0;
    const message = rep.error.message ?? "";
    console.error(`[ocr:vision] erreur API ${code}`, message.slice(0, 300));
    // Codes gRPC : 8 RESOURCE_EXHAUSTED (quota), 14 UNAVAILABLE (saturation).
    const statut = code === 8 ? 429 : code === 14 ? 503 : 0;
    if (statut) throw new ErreurHttp(statut, message);
    return null;
  }

  const texte = (rep?.fullTextAnnotation?.text ?? rep?.textAnnotations?.[0]?.description ?? "").trim();
  if (!texte) {
    console.error("[ocr:vision] réponse sans texte", JSON.stringify(body).slice(0, 300));
    return null;
  }
  return { texte };
}

/**
 * OCR Mistral AI (api.mistral.ai) — alternative hébergée en UE (RGPD),
 * facturée par page. Envoie l'image en base64 (data URL) et concatène le
 * markdown des pages. Réf. : https://docs.mistral.ai/capabilities/document/.
 */
async function mistralOcr(buffer: Buffer): Promise<OcrResult | null> {
  const mime = detecterMime(buffer);
  if (mime !== "image/jpeg" && mime !== "image/png" && mime !== "image/webp") {
    console.error(`[ocr:mistral] format refusé (mime=${mime}) — requête non envoyée`);
    return null;
  }
  try {
    const dataUrl = `data:${mime};base64,${buffer.toString("base64")}`;
    const res = await fetchOcr("https://api.mistral.ai/v1/ocr", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.MISTRAL_API_KEY}`,
      },
      cache: "no-store",
      body: JSON.stringify({
        model: "mistral-ocr-latest",
        document: { type: "image_url", image_url: dataUrl },
      }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as {
      pages?: { markdown?: string }[];
    };
    const texte = (body.pages ?? [])
      .map((p) => p.markdown ?? "")
      .join("\n")
      .trim();
    if (!texte) return null;
    return { texte };
  } catch {
    return null;
  }
}

/**
 * OCR Tesseract.js — local, gratuit, aucune donnée ne quitte la machine
 * (RGPD). Moins précis qu'une API cloud sur documents denses ; suffisant en
 * secours pour un avis de contravention. Langue : français (fra).
 */
async function tesseractOcr(buffer: Buffer): Promise<OcrResult | null> {
  try {
    const { createWorker, PSM } = await import("tesseract.js");
    // Vercel : le cwd est en lecture seule, seule /tmp est écrivable. Le
    // traineddata (fra) est téléchargé au runtime depuis le CDN jsDelivr puis
    // caché dans cachePath — obligatoire en production serverless.
    const cachePath = process.env.NODE_ENV === "production" ? "/tmp" : undefined;
    const worker = await createWorker("fra", undefined, {
      ...(cachePath ? { cachePath } : {}),
    });
    try {
      // PSM SINGLE_BLOCK : assume un bloc de texte uniforme — mieux adapté
      // à un avis de contravention dense que l'auto-détection de mise en page.
      await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_BLOCK });
      const { data } = await worker.recognize(buffer);
      const texte = data.text?.trim();
      if (!texte) return null;
      return { texte, confiance: data.confidence };
    } finally {
      await worker.terminate();
    }
  } catch (err) {
    // Journalisé pour diagnostic (Vercel) : sans ce log, l'échec OCR est
    // totalement invisible (le flux continue, champs simplement non pré-remplis).
    console.error("[ocr:tesseract] échec :", err);
    return null;
  }
}

/**
 * OCR **local et gratuit**, sans jamais appeler une API payante (Gemini /
 * Vision / Mistral). Sert à la démo publique (`/deposer`) : un visiteur peut
 * téléverser un fichier sans épuiser le quota Gemini partagé avec les dossiers
 * clients. Pour un PDF, la couche texte est lue localement (pdfjs-dist) ;
 * pour une image, tesseract directement. Un PDF scanné (sans texte) rend null
 * — la saisie manuelle reste le dernier recours.
 */
export async function extrairePvLocal(buffer: Buffer): Promise<OcrResult | null> {
  if (detecterMime(buffer) === "application/pdf") {
    const texte = await extraireTextePdfLocal(buffer);
    return texte ? { texte } : null;
  }
  return tesseractOcr(buffer);
}

/** Provider de dev/E2E : retourne un texte de PV fictif déterministe.
 * Six documents de référence — le nom du fichier téléversé (optionnel)
 * permet aux specs E2E de déposer un vrai document de pack (arrêté 3F,
 * lettre 48SI, rétention, 48N, ordonnance) au lieu du PV d'amende, sans
 * jamais toucher aux autres specs (fichier « pv.png » par défaut). */
const MOCK_PV_AMENDE = `CONTRAVENTION
N° 123456789
Titulaire : MARTIN Jean
Adresse : 12 RUE DE LA PAIX 75001 PARIS
Vous êtes avisé d'une infraction commise le 01/07/2026 à 14h32.
Véhicule : AB-123-CD
Montant : 68 €
Règlement par télépaiement : 123456789 02
N° de télé-paiement 123456789, clé 02`;

const MOCK_ARRETE_3F = `ARRÊTÉ PRÉFECTORAL N° 2026-0451
Préfecture du Rhône
Titulaire : MARTIN Jean
Adresse : 12 RUE DE LA PAIX 75001 PARIS
ARRÊTÉ DE SUSPENSION DU PERMIS DE CONDUIRE
Véhicule : AB-123-CD
Infraction commise le 01/07/2026 à 14h32
Motif : excès de vitesse
Fait à Lyon, le 05/07/2026 à 09h00`;

const MOCK_LETTRE_48SI = `LETTRE 48 SI
INVALIDATION DE MON PERMIS DE CONDUIRE POUR SOLDE DE POINTS NUL
Titulaire : MARTIN Jean
Adresse : 12 RUE DE LA PAIX 75001 PARIS
Récapitulatif des retraits :
05/03/2026 : retrait de 6 points
05/03/2026 : retrait de 4 points
Notifiée le 20/03/2026`;

const MOCK_RETENTION = `NOTIFICATION DE RÉTENTION DU PERMIS DE CONDUIRE
Préfecture du Rhône
Titulaire : MARTIN Jean
Adresse : 12 RUE DE LA PAIX 75001 PARIS
Rétention immédiate du permis
Durée : 3 mois
Notifiée le 01/08/2026`;

const MOCK_48N = `LETTRE 48 N
NOTIFICATION DE RETRAIT DE POINTS
Titulaire : MARTIN Jean
Adresse : 12 RUE DE LA PAIX 75001 PARIS
Solde restant : 4 points
Il est retiré 2 points
Date de la décision : 15/06/2026`;

const MOCK_ANNULATION = `TRIBUNAL ADMINISTRATIF DE LYON
ORDONNANCE N° 2026-114
Titulaire : MARTIN Jean
Adresse : 12 RUE DE LA PAIX 75001 PARIS
Le juge des référés annule la décision de suspension du permis de conduire`;

/** Avis de 4e classe (135 €) : contentieux contraventionnel, offre 149 €. */
const MOCK_PV_CONTENTIEUX = `CONTRAVENTION
N° 123456789
Titulaire : MARTIN Jean
Adresse : 12 RUE DE LA PAIX 75001 PARIS
Vous êtes avisé d'une infraction commise le 01/07/2026 à 14h32.
Véhicule : AB-123-CD
Montant : 135 €
Règlement par télépaiement : 123456789 02
N° de télé-paiement 123456789, clé 02`;

/** Amende forfaitaire délictuelle : orientation avocat, aucun débit. */
const MOCK_PV_DELIT = `AMENDE FORFAITAIRE DÉLICTUELLE
Titulaire : MARTIN Jean
Adresse : 12 RUE DE LA PAIX 75001 PARIS
Infraction commise le 01/07/2026 à 14h32.
Véhicule : AB-123-CD
Montant : 200 €`;

async function mockOcr(nomFichier?: string): Promise<OcrResult | null> {
  const nom = (nomFichier ?? "").toLowerCase();
  if (nom.includes("48si")) return { texte: MOCK_LETTRE_48SI, confiance: 100 };
  if (nom.includes("arrete")) {
    return { texte: MOCK_ARRETE_3F, confiance: 100 };
  }
  if (nom.includes("retention")) return { texte: MOCK_RETENTION, confiance: 100 };
  if (nom.includes("48n")) return { texte: MOCK_48N, confiance: 100 };
  if (nom.includes("annulation")) return { texte: MOCK_ANNULATION, confiance: 100 };
  if (nom.includes("contentieux")) {
    return { texte: MOCK_PV_CONTENTIEUX, confiance: 100 };
  }
  if (nom.includes("delit")) return { texte: MOCK_PV_DELIT, confiance: 100 };
  return { texte: MOCK_PV_AMENDE, confiance: 100 };
}

/** Date slashes/barres, jamais à l'intérieur d'une date ISO
 * (« 2026-07-01 » ne doit pas être lu en « 26-07-01 »). */
const DATE_RE = /(?<!\d)(\d{2}[\/-]\d{2}[\/-]\d{2,4})/;
/** Date en toutes lettres : « 1er juillet 2026 », « 15 déc. 2026 ». */
const DATE_TEXTUELLE_RE = /\b(\d{1,2})(?:er|\.)?\s+([A-Za-zÀ-ÿ]{3,9})\.?\s+(\d{4})\b/;
/** Date ISO déjà formatée par certains OCR (Gemini le demande explicitement). */
const DATE_ISO_RE = /\b(\d{4})-(\d{2})-(\d{2})\b/;
/** Date de l'infraction près d'un libellé explicite (« infraction commise
 * le… », « date des faits… ») — prioritaire sur la première date libre, qui
 * peut être la date d'émission (le délai de contestation en dépend). */
const DATE_INFRACTION_RE =
  /\b(?:infraction\s+commise|infraction\s+constat[ée]e|date\s+des\s+faits|commise\s+le|constat[ée]e\s+le|relev[ée]e\s+le)\s*[:\-]?\s*([^\n]{0,40})/i;
const HEURE_RE = /(\d{1,2})[hH:](\d{2})/;
const MONTANT_RE = /(\d{1,3}(?:[\s.]\d{3})*(?:[,.]\d{2})?)\s*(?:€|euros?)/i;
/** Montant près du libellé « montant » — accepte l'absence de symbole € (un
 * OCR qui perd le symbole ne doit pas vider le montant). */
const MONTANT_LIBELLE_RE = /\bmontant\s*(?:de\s+l['’]?amende\s*forfaitaire)?\s*[:\-]?\s*(\d{1,3}(?:[\s.]\d{3})*(?:[,.]\d{2})?)\s*(?:€|euros?)?/i;
const NUM_RE = /(\d{3,4}[\s-]?\d{3,4}[\s-]?\d{3,4})/;
/** Numéro près d'un libellé d'avis (« N° d'avis… », « Numéro de l'avis : » —
 * la forme officielle des avis) — évite de capter un montant, une date ou le
 * n° de télépaiement, et surtout de retomber sur le repli NUM_RE (12 chiffres
 * max) qui tronquait les vrais numéros d'avis (14 chiffres). */
const NUM_AVIS_RE = /\b(?:n[°º]\s*d['’]?\s*avis|num[ée]ro\s+de\s+l['’]\s*avis|n[°º]\s+de\s+l['’]\s*avis|avis(?:\s+de\s+contravention)?\s+n[°º]|proc(?:è|e)s-verbal\s+n[°º])\s*[^\d]{0,30}(\d[\d\s.-]{7,18}\d)/i;
/** Télépaiement : numéro de paiement en ligne (2 formats : groupé ou avec
 * espaces, le nom n° 1234567890123). */
const TELEPAIEMENT_RE = /t[ée]l[ée]?[-\s]?paiement\s*(?:n[°º])?\s*[^\d]{0,15}(\d[\d\s-]{7,18}\d)/i;
/** Clé de télépaiement (1 à 2 chiffres) — jamais extraite ailleurs. */
const CLE_TELEPAIEMENT_RE = /\bcl[ée]\s*[:\-]?\s*(\d{1,2})\b/i;

/** Plaque SIV moderne : AB-123-CD (séparateurs espace ou tiret). */
const PLAQUE_SIV_RE = /\b[A-Z]{2,3}[\s-]\d{2,4}[\s-][A-Z]{2}\b/;
/** Plaque FNI (ancien format) : 1234 AB 75. */
const PLAQUE_FNI_RE = /\b\d{2,4}[\s-][A-Z]{1,2}[\s-]\d{2,3}\b/;
/** Passage permissif : 3 segments libres (lettres ou chiffres) — sert à
 * réparer les confusions d'OCR (0↔O, 1↔I) en contexte véhicule. */
const PLAQUE_PERMISE_RE = /\b([A-Z0-9]{2,4})[\s-]([A-Z0-9]{2,4})[\s-]([A-Z0-9]{2,3})\b/;
/** Adresse : tolérant — numéro + rue/bd/av/... + code postal + ville. Le code
 * postal peut être sur la ligne suivante (« 15 Rue des Lilas, Apt 4B↵75011
 * PARIS ») : sans ce `\s+`, seul le repli (peu propre) captait l'adresse. */
const ADRESSE_RE = /\b\d{1,4}\s+(?:rue|avenue|av\.?|boulevard|bd|chemin|impasse|all[eé]e|place|route|quai)[^\n]{0,60}\s+\d{5}\s+[A-Za-zÉÈÀÂÊÎÔÛÇéèàâêîôûç\- ]{2,40}/i;
const ADRESSE_FALLBACK_RE = /\b\d{5}\s+[A-ZÉÈÀÂÊÎÔÛÇ][A-ZÉÈÀÂÊÎÔÛÇa-zéèàâêîôûç\- ]{2,30}\b/;
/** Adresse au format « code postal + VILLE + rue » (ordre produit par le
 * texte PDF aplati, ex. « 75008 PARIS 45 Rue de la Simulation Électronique »).
 * Ville en majuscules puis rue (numéro + voie). */
const ADRESSE_CP_VILLE_RUE_RE =
  /\b(\d{5})\s+([A-ZÉÈÀÂÊÎÔÛÇ][A-ZÉÈÀÂÊÎÔÛÇ\-]{1,30})\s+(\d{1,4}\s+(?:rue|avenue|av\.?|boulevard|bd|chemin|impasse|all[eé]e|place|route|quai|cours)[^\n]{0,60})/i;
/** Lieu d'infraction : après "lieu" ou "à" + adresse. */
const LIEU_RE = /lieu[^\n]{0,5}[:\-]\s*([^\n]{5,80})/i;
const LIEU_FALLBACK_RE = /(?:à|au|lieu)\s+([A-ZÉÈÀÂÊÎÔÛÇa-zéèàâêîôûç0-9][^\n]{5,60})/i;
/** Nom du titulaire : exclusivement près d'un libellé explicite (« Titulaire :
 * MARTIN Jean », « NOM/PRÉNOM : … », « Destinataire : … ») — jamais déduit
 * d'une ligne libre (anti-hallucination). Même ligne uniquement (jamais `\s`
 * qui inclut `\n` : sinon « MARTIN Jean↵Adresse : … » avalerait la rubrique). */
const NOM_RE = /\b(?:nom\s*\/\s*pr[eé]nom|nom\s+du\s+titulaire|titulaire|propri[eé]taire|destinataire(?:\s+fictif)?|redevable|identit[eé]|conducteur|pr[eé]nom|nom)\s*[:\-]\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ'’\- \t]{1,59})/iu;
/** Nom/prénom par civilité : « M. DUPONT JEAN », « MME MARTIN SOPHIE »,
 * mais aussi les variantes des avis réels : « Monsieur Jean-Marc DUPONT »
 * (civilité en toutes lettres, prénom composé, ordre Prénom NOM, casse mixte)
 * et « Madame Alice Martin ». Capture, après la civilité, 2 à 3 mots de nom
 * de personne (chacun commençant par une majuscule ou tout en capitales) —
 * jamais un simple libellé de rubrique (anti-hallucination). */
const NOM_CIVILITE_GLOUTON =
  /\b(Monsieur|Madame|MME?\.?|M\.)\s*[:\-]?\s*([A-ZÀ-Ÿ][A-Za-zÀ-ÿ'’\-]*(?:\s+[A-ZÀ-Ÿ][A-Za-zÀ-ÿ'’\-]*)?)/;
/** Radar : « Appareil : RADAR TYPE MESTA 210C - N° 1248 » (avis de vitesse). */
const RADAR_RE = /\b(?:appareil(?:\s+de\s+mesure)?|cin[eé]mom[eè]tre|radar)\s*[:\-]\s*([^\n]{3,70})/i;
/** Date de vérification périodique du cinémomètre — libellé obligatoire
 * (« Appareil de contrôle homologué » : « Date de vérification : … »,
 * « Vérification périodique du … », « Dernière vérification le … »). Jamais
 * de date déduite sans libellé : c'est la preuve d'entretien annuel. */
const DATE_VERIF_RE =
  /\b(?:derni[eè]re\s+)?(?:date\s+de\s+v[ée]rification(?:\s+p[ée]riodique)?|v[ée]rification\s+p[ée]riodique)\s*(?:du|le)?\s*[:\-]?\s*(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\s+[A-Za-zÀ-ÿ]{3,9}\.?\s+\d{4})/i;

// --- Pack 3F / 48SI (Télérecours Citoyens) : horodatages par libellé ------
/** Signature de l'arrêté : « Signé le 12/03/2026 », « Date de signature :
 * … », « Fait à PARIS, le 3 mars 2026 ». Le libellé est obligatoire et la
 * date doit suivre immédiatement (même fenêtre) : jamais une date prise au
 * hasard dans le corps du document. */
const SIGNATURE_RE =
  /\b(?:sign[ée]e?\s+le|date\s+de\s+signature\s*(?:de\s+l['’]arr[eê]t[eé])?\s*:?\s*|fait[ea]?\s+à\s+[^\n,]{2,50},?\s*le\s+)([^\n]{0,35})/i;
/** Notification de la décision : libellé de réception/recommandé d'abord
 * (« notifiée le … », « notification du … », « avis de réception … le … »). */
const NOTIFICATION_RE =
  /\b(?:notifi[ée]e?\s+le|notification\s+(?:le|du)|avis\s+de\s+r[ée]ception[^\n]{0,60}?(?:le|du)|lettre\s+recommand[ée]e[^\n]{0,60}?(?:le|du)|re[çc]ue?\s+le)([^\n]{0,35})/i;
/** Heure française « 14h30 » (séparateur h/H seulement : un point de date
 * comme « 12.03.2026 » ne doit jamais être lu en heure). */
const HEURE_H_RE = /\b([0-2]?\d)[hH]([0-5]\d)\b/;
// --- OCR v2 (lots N1/N1d) : champs complémentaires, libellé obligatoire ----
/** NEPH : numéro d'inscription au fichier national — libellé exigé, puis
 * alphanumérique nettoyé (6 à 20 après nettoyage, jamais un montant). */
const NEPH_RE = /\bn\.?e\.?p\.?h\.?\s*[:\-]?\s*([A-Za-z0-9][A-Za-z0-9 .-]{5,19})/i;
/** Solde de points : « Solde restant : 4 », « solde de points : 0 » —
 * « SOLDE DE POINTS NUL » n'a aucun chiffre et n'est donc jamais lu. */
const SOLDE_POINTS_RE =
  /\bsolde(?:\s+de\s+points)?(?:\s+restant)?\s*[:\-]?\s*(\d{1,2})\b/i;
const IL_RESTE_POINTS_RE = /\bil\s+reste\s+(\d{1,2})\s+points?\b/i;
/** Date d'émission officielle (« Date de l'avis : … », « Date de la décision :
 * … », « émis le … ») — distincte de la notification (libellé différent). */
const DATE_EMISSION_RE =
  /\b(?:date\s+de\s+(?:l['’]avis|la\s+d[ée]cision|l['’][eé]mission)|[ée]mis\s+le)\s*[:\-]?\s*([^\n]{0,35})/i;
/** Nature de l'infraction : « Nature : Excès de vitesse … » (même ligne). */
const NATURE_INFRACTION_RE = /\bnature\s*[:\-]\s*([^\n]{3,140})/i;

/** Segment lettre : chiffres d'OCR (0→O, 1→I) réparés ; null si autre chiffre. */
function segLettres(s: string): string | null {
  const v = s.replace(/0/g, "O").replace(/1/g, "I");
  return /\d/.test(v) ? null : v;
}

/** Segment chiffres : lettres d'OCR (O→0, I/l→1) réparées ; null si autre lettre. */
function segChiffres(s: string): string | null {
  const v = s.replace(/[Oo]/g, "0").replace(/[Il]/g, "1");
  return /[A-Z]/.test(v) ? null : v;
}

/** Essai permissif de plaque (SIV puis FNI) avec réparation des confusions
 * d'OCR, strictement validé : un segment invalide = pas de plaque. */
function plaquePermise(source: string): string | undefined {
  const m = source.match(PLAQUE_PERMISE_RE);
  if (!m) return undefined;
  const [, a, b, c] = m;
  // SIV : lettres - chiffres - lettres
  const l1 = segLettres(a);
  const ch = segChiffres(b);
  const l2 = segLettres(c);
  if (l1 && ch && l2) return `${l1}-${ch}-${l2}`;
  // FNI : chiffres - lettres - chiffres
  const c1 = segChiffres(a);
  const l = segLettres(b);
  const c2 = segChiffres(c);
  if (c1 && l && c2) return `${c1}-${l}-${c2}`;
  return undefined;
}

function extrairePlaque(texte: string): string | undefined {
  // Toutes les fenêtres-clé du document, dans l'ordre du texte : un PV réel
  // mentionne « véhicule » (section 1, souvent sans plaque) AVANT la vraie
  // ligne « Immatriculation : AA-123-BB » (section 3) — la première fenêtre
  // seule étouffait l'extraction (lacune détectée en prod le 2026-10-06).
  const fenetres = [...texte.matchAll(
    /(?:v[eé]hicule|plaque|immatriculation|v[eé]rificateur)[^\n]{0,60}/gi,
  )].map((m) => m[0]);

  for (const f of fenetres) {
    const fni = f.match(PLAQUE_FNI_RE);
    if (fni) return fni[0].replace(/\s+/g, "-").toUpperCase();
    const siv = f.match(PLAQUE_SIV_RE);
    if (siv) return siv[0].replace(/\s+/g, "-").toUpperCase();
  }

  // Repli strict sur l'ensemble du texte : une plaque présente sans libellé
  // (ou dont le libellé n'est pas dans la liste) reste détectable.
  const fniTexte = texte.match(PLAQUE_FNI_RE);
  if (fniTexte) return fniTexte[0].replace(/\s+/g, "-").toUpperCase();
  const sivTexte = texte.match(PLAQUE_SIV_RE);
  if (sivTexte) return sivTexte[0].replace(/\s+/g, "-").toUpperCase();

  // Secours uniquement en contexte véhicule : les confusions 0/O et 1/I de
  // l'OCR ne doivent pas faire échouer la lecture — mais jamais globalement
  // (« 12 h 30 », dates… ne doivent pas devenir des plaques).
  for (const f of fenetres) {
    const permissive = plaquePermise(f);
    if (permissive) return permissive;
  }
  return undefined;
}

const MOIS_FR: Record<string, string> = {
  janv: "01", fevr: "02", mars: "03", avr: "04", mai: "05", juin: "06",
  juil: "07", aout: "08", sept: "09", oct: "10", nov: "11", dec: "12",
};

/** « juillet » → « 07 » (accents normalisés) ; null si ce n'est pas un mois. */
function moisVersNumero(token: string): string | null {
  const t = token
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  for (const [prefixe, num] of Object.entries(MOIS_FR)) {
    if (t.startsWith(prefixe)) return num;
  }
  return null;
}

/** Date au format ISO, quel que soit le rendu de l'OCR (slashes, toutes
 * lettres, ISO) — validée (mois 01-12, jour 01-31) pour ne jamais produire
 * une date absurde. Absente si aucun format fiable. */
function extraireDate(texte: string): string | undefined {
  // ISO d'abord : DATE_RE sinon le décrocherait à l'intérieur (« 26-07-01 »).
  const iso = texte.match(DATE_ISO_RE);
  if (iso) {
    const jour = Number(iso[3]);
    const mois = Number(iso[2]);
    if (jour >= 1 && jour <= 31 && mois >= 1 && mois <= 12) {
      return `${iso[1]}-${iso[2]}-${iso[3]}`;
    }
  }

  const slash = texte.match(DATE_RE);
  if (slash) {
    const [d, m, y] = slash[1].split(/[/-]/);
    const jour = Number(d);
    const mois = Number(m);
    if (jour >= 1 && jour <= 31 && mois >= 1 && mois <= 12) {
      return `${y.length === 4 ? y : `20${y}`}-${m}-${d}`;
    }
  }

  const tex = texte.match(DATE_TEXTUELLE_RE);
  if (tex) {
    const mois = moisVersNumero(tex[2]);
    const jour = Number(tex[1]);
    if (mois && jour >= 1 && jour <= 31) {
      return `${tex[3]}-${mois}-${String(jour).padStart(2, "0")}`;
    }
  }
  return undefined;
}

/**
 * N° d'avis, préféré près d'un libellé (« N° d'avis… », « avis de
 * contravention n°… »), sinon n'importe quel « n° » dont le contexte n'est
 * pas un paiement, sinon repli historique (premier groupe de chiffres).
 * Jamais de chiffres inventés : si rien de fiable, indéfini.
 */
function extraireNumPv(texte: string): string | undefined {
  const avis = texte.match(NUM_AVIS_RE);
  if (avis) return avis[1].replace(/[\s.-]/g, "");

  for (const m of texte.matchAll(/n[°º][^\d\n]{0,30}(\d[\d\s.-]{7,18}\d)/gi)) {
    const debut = m.index ?? 0;
    const contexte = texte.slice(Math.max(0, debut - 45), debut);
    if (/paiement/i.test(contexte)) continue; // n° de télépaiement ≠ n° d'avis
    return m[1].replace(/[\s.-]/g, "");
  }

  const fallback = texte.match(NUM_RE);
  return fallback ? fallback[1].replace(/[\s-]/g, "") : undefined;
}

/**
 * Classe le document scanné en catégorie OCR v2 (contrat 7 valeurs) :
 * « INVALIDATION_48SI » (solde de points nul), « PERTE_POINTS_48 »
 * (notification 48N), « RETENTION_TERRAIN » (rétention immédiate),
 * « ANNULATION_JUDICIAIRE » (juridiction + annulation), « SUSPENSION_
 * PREFECTORALE » (arrêté 3F), « AMENDE_ANTAI » (avis de contravention) —
 * sinon indéfini (jamais de classement fabriqué ; le miroir `docType` en
 * découle via `docTypePourCategorie`, cf. `doc-v2.ts`).
 *
 * Ordre décroissant de spécificité : 48SI d'abord (motif très spécifique),
 * puis 48N — un courrier 48SI ne doit jamais retomber sur 48N ni sur le
 * pack 3F ; l'annulation judiciaire avant la suspension (une ordonnance
 * annulant une suspension mentionne « décision de suspension »).
 */
function classifierCategorie(
  texte: string,
): CategorieDocument | undefined {
  if (
    /\b48\s*si\b/i.test(texte) ||
    /solde\s+(?:de\s+points\s+)?nul/i.test(texte) ||
    (/(?:invalidation|invalider)/i.test(texte) &&
      /nombre\s+de\s+points[^\n]{0,60}nul/i.test(texte))
  ) {
    return "INVALIDATION_48SI";
  }
  if (
    // « 48 n°… » (renvoi d'article) n'est jamais une lettre 48N.
    /\b48\s*n(?![°º\d])/i.test(texte) ||
    /(?:notification|lettre)[^\n]{0,60}retrait\s+de\s+points/i.test(texte)
  ) {
    return "PERTE_POINTS_48";
  }
  if (
    /r[ée]tention[^\n]{0,80}(?:permis|d[ée]cision|imm[ée]diat|mesure)|(?:permis|d[ée]cision)[^\n]{0,60}r[ée]tention/i.test(
      texte,
    )
  ) {
    return "RETENTION_TERRAIN";
  }
  if (
    /(?:ordonnance|juge\s+des\s+r[ée]f[ée]r[ée]s|tribunal\s+administratif|conseil\s+d['’]état)/i.test(
      texte,
    ) &&
    /annul/i.test(texte)
  ) {
    return "ANNULATION_JUDICIAIRE";
  }
  if (
    /arr[eê]t[eé][^\n]{0,60}suspension|avis\s+de\s+suspension|suspension[^\n]{0,60}permis|d[ée]cision[^\n]{0,60}suspension/i.test(
      texte,
    )
  ) {
    return "SUSPENSION_PREFECTORALE";
  }
  if (/avis\s+de\s+contravention|proc[eè]s[-\s]verbal|contravention|amende\s+forfaitaire/i.test(texte)) {
    return "AMENDE_ANTAI";
  }
  return undefined;
}

/**
 * Normalise le texte brut de l'OCR en données structurées pour le formulaire
 * d'analyse. Fonction pure, testée unitairement. N'extrait que ce qui est
 * fiable ; le reste reste à la charge de la relecture humaine.
 */
export function normaliserPv(texte: string): Partial<ExtractedData> {
  const result: Partial<ExtractedData> = {};

  const montantMatch = texte.match(MONTANT_LIBELLE_RE) ?? texte.match(MONTANT_RE);
  if (montantMatch) {
    const val = Number(montantMatch[1].replace(/[\s.]/g, "").replace(",", "."));
    if (!Number.isNaN(val)) {
      result.montant = `${val.toFixed(2).replace(".", ",")} €`;
    }
  }

  const numPv = extraireNumPv(texte);
  if (numPv) result.num_pv = numPv;

  const plaque = extrairePlaque(texte);
  if (plaque) result.plaque = plaque;

  // Nom du titulaire : priorité au motif civilité (« M./Monsieur/MME/Madame +
  // 2-3 mots de nom »), repli sur le libellé explicite historique. Le champ
  // « Nom » du formulaire est requis : sans cette règle, un PDF à couche texte
  // laissait le pré-remplissage vide.
  const civilite = texte.match(NOM_CIVILITE_GLOUTON);
  if (civilite) {
    // Le 1er mot après la civilité doit être un nom propre (majuscule initiale).
    // Rejet du vocatif « Monsieur, … » : la civilité est suivie d'une virgule,
    // donc le séparateur `[:\-\s]+` n'aura pas consommé une virgule — le match
    // exige déjà un mot majuscule collé après la civilité.
    const raw = civilite[2].trim();
    const cap = (s: string) =>
      s
        .split(/[-\s]/)
        .map((part) =>
          part ? part[0].toUpperCase() + part.slice(1).toLowerCase() : part,
        )
        .join(s.includes("-") ? "-" : " ");
    const toutMaj = (s: string) => /^[A-ZÀ-Ÿ'’\-]+$/.test(s);
    const mots = raw.split(/\s+/).filter(Boolean);
    // 1 seul mot majuscule (ex. « Monsieur DUPONT ») : c'est le nom, sans prénom.
    if (mots.length === 1) {
      result.nom = cap(mots[0]);
    } else if (mots.length >= 2) {
      const idxNom = mots.findIndex((m) => toutMaj(m) && m.length > 1);
      let nom: string;
      let prenoms: string[];
      if (idxNom >= 0) {
        nom = mots[idxNom];
        prenoms = mots.filter((_, i) => i !== idxNom);
      } else {
        nom = mots[mots.length - 1];
        prenoms = mots.slice(0, mots.length - 1);
      }
      const prenom = prenoms.length ? cap(prenoms.join(" ")) : "";
      result.nom = prenom ? `${prenom} ${cap(nom)}` : cap(nom);
    }
  } else {
    const nomM = texte.match(NOM_RE);
    if (nomM) {
      const nom = nomM[1].replace(/[\s\-–—|:]+$/, "").replace(/\s+/g, " ").trim();
      if (nom.length >= 2 && nom.length <= 60) result.nom = nom;
    }
  }

  // Radar : type de l'appareil + numéro d'identification, près de « Appareil : ».
  const radarM = texte.match(RADAR_RE);
  if (radarM) {
    const ligne = radarM[1];
    const type = ligne.replace(/\s*[-–—]\s*n[°º].*$/i, "").replace(/\s+/g, " ").trim();
    if (type) result.typeRadar = type.slice(0, 60);
    const idM = ligne.match(/\bn[°º]\s*(\d{2,8})\b/i);
    if (idM) result.radarId = idM[1];
  }

  // Vérification périodique du cinémomètre (preuve d'entretien annuel) :
  // uniquement près du libellé officiel, sinon la date d'infraction ou un
  // montant pourrait être captés à tort.
  const verifM = texte.match(DATE_VERIF_RE);
  if (verifM) {
    const iso = extraireDate(verifM[1]);
    if (iso) result.dateVerificationAppareil = iso;
  }

  const dateInfraction = texte.match(DATE_INFRACTION_RE);
  const date =
    (dateInfraction ? extraireDate(dateInfraction[1]) : undefined) ??
    extraireDate(texte);
  if (date) result.date = date;

  // Télépaiement (amendes payables en ligne) : numéro complet + clé, jamais
  // déduits d'un simple montant (≥9 chiffres exigés).
  const teleM = texte.match(TELEPAIEMENT_RE);
  if (teleM) {
    const num = teleM[1].replace(/[\s-]/g, "");
    if (num.length >= 9 && num.length <= 20) result.numTelePaiement = num;
  }
  const cleM = texte.match(CLE_TELEPAIEMENT_RE);
  if (cleM) result.cle = cleM[1];

  const heureMatch = texte.match(HEURE_RE);
  if (heureMatch) {
    result.heure = `${heureMatch[1].padStart(2, "0")}h${heureMatch[2]}`;
  }

  // Adresse : essai strict (rue + code postal, 1 ou 2 lignes) puis repli code
  // postal — borné aux lignes de rue/CP pour ne pas avaler les rubriques
  // voisines (« 4. EMPLACEMENT CLIC », « Titulaire : … »).
  let adresse: string | undefined;
  const adresseMatch = texte.match(ADRESSE_RE);
  if (adresseMatch) {
    adresse = adresseMatch[0];
  } else {
    const cpVilleRue = texte.match(ADRESSE_CP_VILLE_RUE_RE);
    if (cpVilleRue) {
      adresse = `${cpVilleRue[3]} ${cpVilleRue[1]} ${cpVilleRue[2]}`;
    } else {
      const fallback = texte.match(ADRESSE_FALLBACK_RE);
      if (fallback) {
        const idx = fallback.index ?? 0;
        const ligneCp = texte.lastIndexOf("\n", idx) + 1; // ligne du code postal
        const lignePrec =
          ligneCp >= 2 ? texte.lastIndexOf("\n", ligneCp - 2) + 1 : 0;
        const finLigneCp = texte.indexOf("\n", idx);
        const end =
          finLigneCp === -1
            ? Math.min(texte.length, idx + fallback[0].length + 20)
            : finLigneCp;
        adresse = texte.slice(Math.min(lignePrec, idx), end);
      }
    }
  }
  if (adresse) {
    result.adresse = adresse
      .replace(/\s+/g, " ")
      .replace(/[\s\-–—|:]+$/, "")
      .trim()
      .slice(0, 140);
  }

  let lieu: string | undefined;
  const lieuMatch = texte.match(LIEU_RE);
  if (lieuMatch) lieu = lieuMatch[1];
  else {
    const fb = texte.match(LIEU_FALLBACK_RE);
    if (fb) lieu = fb[1];
  }
  if (lieu) result.lieu = lieu.trim().slice(0, 120);

  // SUSPENSION : motif / préfecture / durée.
  // Décision de suspension, notification de rétention, lettre 48/48s : on ne
  // retient que des libellés explicites, et jamais on n'écrase un champ déjà
  // renseigné (l'humain reste maître — human-in-the-loop).
  if (
    /suspension|r[eé]tention|pr[eé]fet|48\s*(?:h|heures)|examen/i.test(texte)
  ) {
    const motifM = texte.match(
      /(?:alcool[eé]mie|stup[eé]fiants?|vitesse|exc[eè]s de vitesse|points? invalid[ée]s?|refus de souffle|d[eé]lits? de conduite)/i,
    );
    if (motifM) result.motif = motifM[0].toLowerCase();

    // Durée : uniquement si libellée, sinon n'importe quel nombre du texte.
    const dureeM = texte.match(
      /dur[ée]e[^0-9]{0,20}(\d+\s*(?:mois|jours?|ans?))/i,
    ) ?? texte.match(
      /(\d+\s*(?:mois|jours?|ans?))\s+de\s+(?:suspension|r[eé]tention)/i,
    );
    if (dureeM) result.duree = dureeM[1].replace(/\s+/g, " ");

    // Préfecture : on isole le nom du service, pas la ligne entière.
    // 1) on capture la queue de ligne (le département commence souvent par un
    //    article minuscule — « de la Gironde » — qu'une regex exigeant une
    //    majuscule manquerait) ;
    // 2) on tronque aux premiers séparateurs de rubric : un tiret **entouré
    //    d'espaces** (« Préfecture du Rhône - Date 01/07 » → « Rhône »), mais
    //    pas le trait d'union interne d'un nom de département
    //    (« Bouches-du-Rhône » doit rester entier).
    const prefM = texte.match(/(?:sous-)?pr[eé]fecture[^\S\n]*([^\n]{1,60})/iu);
    if (prefM?.[1]) {
      const nom = prefM[1]
        .replace(/^(?:de|du|des|la|le|les)\s+/iu, "")
        .split(
          // séparateurs de rubric : tiret ENTOURÉ d'espaces, ponctuation,
          // ou mot-clé précédé d'un espace. Le mot-clé doit être précédé d'une
          // espace sinon « Bouches-du-Rhône » serait coupé sur son « du ».
          /\s+[-–—]\s+|[,;:|()]|\s+(?:du|de|des|dès|date|motif|adresse)\b|\s+n[°º]/iu,
        )[0]
        .replace(/\s+/g, " ")
        .trim();
      if (nom) result.prefecture = nom.slice(0, 80);
    }
  }

  // --- Pack 3F / 48SI : horodatages du pack, hors garde SUSPENSION --------
  // Les courriers 48SI ne mentionnent ni « suspension » ni « préfet » : ces
  // extractions doivent tourner sur TOUS les documents (libellés explicites
  // uniquement — jamais une date fabriquée).
  const categorie = classifierCategorie(texte);
  if (categorie) {
    result.categorie = categorie;
    const docType = docTypePourCategorie(categorie);
    if (docType) result.docType = docType;
  }

  const sigM = texte.match(SIGNATURE_RE);
  if (sigM) {
    const iso = extraireDate(sigM[1]);
    if (iso) {
      result.dateSignatureArrete = iso;
      const h = HEURE_H_RE.exec(sigM[1]);
      if (h) {
        result.heureSignatureArrete = `${h[1].padStart(2, "0")}h${h[2]}`;
      }
    }
  }

  const notifM = texte.match(NOTIFICATION_RE);
  if (notifM) {
    const iso = extraireDate(notifM[1]);
    if (iso) result.dateNotification = iso;
  }

  // Stage de récupération : première date du paragraphe où apparaît le mot
  // « stage » (borné au paragraphe, jamais au document entier).
  const stageIdx = texte.search(/\bstage\b/i);
  if (stageIdx >= 0) {
    const paragraphe = texte.slice(stageIdx).split(/\n{2,}/)[0].slice(0, 160);
    const iso = extraireDate(paragraphe);
    if (iso) result.dateStage = iso;
  }

  // Cumul de retraits de points le même jour (plafond annuel de 8 points,
  // art. L. 223-2 CR) : une ligne = un retrait, groupé par date ; le plus
  // haut cumul de la journée est retenu. Jamais de nombre sans date de ligne.
  const cumuls = new Map<string, number>();
  for (const ligne of texte.split(/\r?\n/)) {
    if (!/point/i.test(ligne) || !/retir|retrait|d[ée]compt/i.test(ligne)) {
      continue;
    }
    const dm = /(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}|\d{4}-\d{2}-\d{2})/.exec(ligne);
    if (!dm) continue;
    const iso = extraireDate(dm[1]);
    if (!iso) continue;
    const nm =
      /(\d{1,2})\s*points?\b/i.exec(ligne) ?? /points?[^\d]{0,15}(\d{1,2})/i.exec(ligne);
    if (!nm) continue;
    const n = Number(nm[1]);
    if (!Number.isFinite(n) || n <= 0 || n > 20) continue;
    cumuls.set(iso, (cumuls.get(iso) ?? 0) + n);
  }
  if (cumuls.size) {
    result.pointsRetiresMemesDate = Math.max(...cumuls.values());
  }

  // --- OCR v2 (lots N1/N1d) : champs complémentaires ------------------------
  // Tous par libellé explicite, bornés — jamais une valeur déduite.
  const nephM = texte.match(NEPH_RE);
  if (nephM) {
    const neph = nephM[1].toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (neph.length >= 6 && neph.length <= 20) result.neph = neph;
  }

  // Solde de points : deux formes, borné 0-14 (plafond du compte).
  const soldeM =
    texte.match(SOLDE_POINTS_RE) ?? texte.match(IL_RESTE_POINTS_RE);
  if (soldeM) {
    const n = Number(soldeM[1]);
    if (Number.isFinite(n) && n >= 0 && n <= 14) result.soldePoints = n;
  }

  // Points retirés (48N) : « retrait de N points », « retiré N points »,
  // « N points retirés » — ambigu (plusieurs valeurs distinctes) → ignoré
  // (le cumul daté `pointsRetiresMemesDate` reste la mesure fiable).
  // `[…^\s]*` et non `\w*` : « retiré » porte un accent hors classe \w.
  const pointsVus = new Set<number>();
  for (const m of texte.matchAll(
    /(?:retrait|retir[^\s]*|décompt[^\s]*)\s+(?:de\s+)?(\d{1,2})\s*points?\b/gi,
  )) {
    pointsVus.add(Number(m[1]));
  }
  for (const m of texte.matchAll(
    /(\d{1,2})\s+points?\s+(?:retir[^\s]*|décompt[^\s]*)/gi,
  )) {
    pointsVus.add(Number(m[1]));
  }
  if (pointsVus.size === 1) {
    const n = [...pointsVus][0];
    if (n >= 1 && n <= 14) result.pointsEncourus = n;
  }

  const dateEmM = texte.match(DATE_EMISSION_RE);
  if (dateEmM) {
    const iso = extraireDate(dateEmM[1]);
    if (iso) result.dateEmission = iso;
  }

  const natureM = texte.match(NATURE_INFRACTION_RE);
  if (natureM) {
    const libelle = natureM[1].replace(/\s*[-–—]+$/, "").trim();
    if (libelle.length >= 3) result.libelleInfraction = libelle.slice(0, 140);
  }

  // Repli déterministe (LOT A4) : les providers non-Gemini (vision, mistral,
  // tesseract) n'ont pas d'extrait structuré — on reconstruit la nature par
  // mots-clés sur le texte brut. Jamais de valeur inventée.
  if (!result.natureInfraction) {
    const n = reconnaitreNatureInfraction(texte);
    if (n) result.natureInfraction = n;
  }
  if (!result.natureMesure) {
    const n = reconnaitreNatureMesure(texte);
    if (n) result.natureMesure = n;
  }

  return result;
}

/** Un champ structuré n'est « fiable » (et donc jamais remplacé par la regex)
 * que s'il respecte son format : sinon une valeur incohérente venant du
 * provider (ex : plaque = numéro de dossier « 545526 ») étouffe la regex. */
function formatChampFiable(cle: string, valeur: string): boolean {
  if (cle === "plaque") {
    return PLAQUE_SIV_RE.test(valeur) || PLAQUE_FNI_RE.test(valeur);
  }
  if (cle === "date") {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valeur);
    if (!m) return false;
    const mois = Number(m[2]);
    const jour = Number(m[3]);
    return mois >= 1 && mois <= 12 && jour >= 1 && jour <= 31;
  }
  return true;
}

/**
 * Pré-remplissage du formulaire d'analyse : **champs structurés du provider
 * (Gemini) d'abord, puis complément par les regex locales** sur le texte.
 *
 * Avant cette fusion, `createDossier` appliquait `struct OU normaliserPv` —
 * jamais les deux : un PDF à couche texte (lecture locale, extrait absent)
 * laissait le champ « Nom » vide alors que « Titulaire : MARTIN Jean » était
 * dans le texte, et les scans sans Gemini (repli) perdaient
 * prefecture/duree/motif. Règle : la regex ne remplace une valeur structurée
 * que si celle-ci est absente/vide **ou au format invalide** (plaque/date).
 */
export function fusionnerPrefill(
  extrait: Partial<ExtractedData> | undefined,
  texte: string,
): Record<string, string> {
  const prefill: Record<string, string> = {};
  if (extrait) {
    for (const [cle, valeur] of Object.entries(extrait)) {
      if (typeof valeur === "string" && valeur.trim()) prefill[cle] = valeur;
    }
  }
  const regex = normaliserPv(texte);
  for (const [cle, valeur] of Object.entries(regex)) {
    // Nombre (cumul de points 48SI) → texte : le pré-remplissage du dépôt est
    // un Record<string, string> stocké en JSON ; l'analyse reconvertis
    // (`valeurSuperieure` lit les deux formes).
    const brut =
      typeof valeur === "number" && Number.isFinite(valeur)
        ? String(valeur)
        : valeur;
    if (typeof brut !== "string" || !brut.trim()) continue;
    const actuel = prefill[cle];
    if (!actuel) {
      prefill[cle] = brut; // champ absent → comblé
    } else if (!formatChampFiable(cle, actuel) && formatChampFiable(cle, brut)) {
      prefill[cle] = brut; // format invalide remplacé par la valeur regex
    }
  }
  return prefill;
}
