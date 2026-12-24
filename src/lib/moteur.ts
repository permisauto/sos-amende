import { formaterDateFr } from "./envoi";
import {
  ajouterJoursFrances,
  ajouterMoisFrancs,
  reporterJourOuvrable,
} from "./delais";

/**
 * Catégories documentaires (OCR v2, lots N1+N2) : classement sémantique du
 * document scanné, plus fin que le `docType` pack (3F/48SI). Les deux restent
 * alignés par `docTypePourCategorie`/`alignerDocType` (`doc-v2.ts`) : une
 * catégorie sans équivalent pack (48N, annulation judiciaire) n'impose aucun
 * `docType` — le moteur n'applique alors aucune règle cloisonnée.
 * Jamais fabriquée : les regex n'écrivent une catégorie que si le texte est
 * reconnu ; `INCONNU` vient uniquement du provider structuré (Gemini).
 */
export const CATEGORIES_DOCUMENT = [
  "AMENDE_ANTAI",
  "RETENTION_TERRAIN",
  "SUSPENSION_PREFECTORALE",
  "INVALIDATION_48SI",
  "PERTE_POINTS_48",
  "ANNULATION_JUDICIAIRE",
  "INCONNU",
] as const;
export type CategorieDocument = (typeof CATEGORIES_DOCUMENT)[number];

/** Nature de l'infraction (LOT A4 — reconnaissance structurée du document).
 * Distincte de la catégorie (le contenant) : la nature décrit le fait reproché
 * (stationnement, excès de vitesse…). Repli déterministe par mots-clés si Gemini
 * ne renvoie rien ou renvoie une valeur hors liste. */
export const NATURES_INFRACTION = [
  "STATIONNEMENT",
  "EXCES_VITESSE",
  "FEU_ROUGE_STOP",
  "TELEPHONE_CEINTURE_COMPORTEMENT",
  "DOCUMENTS_CONTROLE_TECHNIQUE",
  "FPS",
  "AUTRE",
] as const;
export type NatureInfraction = (typeof NATURES_INFRACTION)[number];

/** Nature de la mesure prise sur le permis (LOT A4). */
export const NATURES_MESURE = [
  "SUSPENSION_PREFECTORALE",
  "INVALIDATION_48SI",
  "RETENTION",
  "ANNULATION_JUDICIAIRE",
  "PERTE_POINTS",
  "AUTRE",
] as const;
export type NatureMesure = (typeof NATURES_MESURE)[number];

/** Mesure technique lue sur le document (alcootest mg/L, vitesse km/h). */
export type Mesure = {
  valeur: number;
  unite: "mg/L" | "g/L" | "km/h";
  /** Valeur retenue par l'administration si distincte de la mesure (optionnelle). */
  retenu?: number;
};

/** Section « statut_import » du contrat OCR v2 (identification du document). */
export type DocV2StatutImport = {
  identifiant_document?: string;
  numero_neph_dossier?: string;
  date_emission_officielle?: string;
  date_notification_mentionnee?: string;
  /** Émetteur de la décision (préfecture pour une suspension). */
  prefecture_emettrice?: string;
  /** N° de télépaiement (amendes payables en ligne). */
  numero_telepaiement?: string;
  /** Clé de télépaiement (1-2 chiffres). */
  cle_telepaiement?: string;
  /** Date de signature de l'arrêté / de la lettre 48SI. */
  date_signature?: string;
  /** Heure de signature de la décision. */
  heure_signature?: string;
};

/** Section « profil_client » du contrat OCR v2 (titulaire). */
export type DocV2ProfilClient = {
  nom?: string;
  prenom?: string;
  adresse_postale_brute?: string;
};

/** Section « faits_et_infraction » du contrat OCR v2. */
export type DocV2FaitsInfraction = {
  date_faits?: string;
  heure_faits?: string;
  lieu_exact?: string;
  nature_infraction_libelle?: string;
  immatriculation_vehicule?: string;
  /** Motif de la mesure (alcool, stupéfiants, excès de vitesse…). */
  motif_suspension?: string;
  /** Type de l'appareil radar (« MESTA 210C », …). */
  type_radar?: string;
  /** N° d'identification du radar (appareil de contrôle). */
  numero_radar?: string;
  /** Date de vérification périodique du cinémomètre (preuve d'entretien). */
  date_verification_cinemometre?: string;
  /** Date d'un stage de sensibilisation mentionné sur le document. */
  date_stage?: string;
};

/** Section « impact_et_sanctions_financieres » du contrat OCR v2. */
export type DocV2ImpactSanctions = {
  montant_amende_euros?: number;
  retrait_points_encouru?: number;
  solde_points_apres_infraction?: number;
  duree_retrait_permis_mois?: number;
  mesure_technique?: Mesure;
};

/**
 * Document structuré extrait par l'OCR v2 : le prompt impose ces 4 sections
 * (valeurs absentes = null), le parser (`doc-v2.ts`) isole chaque champ et
 * n'indexe une section que si elle porte au moins une donnée.
 */
export type DocV2 = {
  categorie: CategorieDocument;
  statut_import?: DocV2StatutImport;
  profil_client?: DocV2ProfilClient;
  faits_et_infraction?: DocV2FaitsInfraction;
  impact_et_sanctions_financieres?: DocV2ImpactSanctions;
  /** Nature de l'infraction (LOT A4) — racine « classification ». */
  nature_infraction?: NatureInfraction;
  /** Nature de la mesure sur le permis (LOT A4) — racine « classification ». */
  nature_mesure?: NatureMesure;
};

export type ExtractedData = {
  nom?: string;
  plaque?: string;
  num_pv?: string;
  date?: string; // ISO yyyy-mm-dd
  heure?: string;
  numTelePaiement?: string;
  cle?: string;
  montant?: string;
  // Voie de procédure détectée (module `procedure.ts`) : amende forfaitaire
  // (classes 1-3), contentieux contraventionnel (classes 4-5, consignation
  // obligatoire) ou délit (avocat nécessaire, aucun débit). Stockée dans
  // `extractedData` pour que la fiche dossier, le paiement et le juriste la
  // lisent sans recalcul. `INCONNU` = choix du client.
  voieProcedure?: "AMENDE_FORFAITAIRE" | "AMENDE_MAJOREE" | "CONTENTIEUX_CONTRAVENTION" | "DELIT" | "FPS" | "INCONNU";
  classeContravention?: number;
  consignationMontant?: number;
  typeRadar?: string;
  radarId?: string;
  adresse?: string; // adresse du titulaire / lieu - vérifiable
  lieu?: string; // lieu de l'infraction (AMENDE) ou lieu de rétention (SUSPENSION)
  prefecture?: string; // préfecture émettrice (SUSPENSION)
  duree?: string; // durée de suspension (SUSPENSION)
  motif?: string; // motif de suspension (alcool, stup, vitesse...)
  conditions_meteo?: string;
  travaux_présents?: boolean;
  plaqueIncorrecte?: boolean;
  adresseIncorrecte?: boolean;
  preuveEtalonnage?: string;
  /** Date de vérification périodique du cinémomètre, lue sur le PV (rubrique
   * « Appareil de contrôle homologué ») — base de la preuve d'entretien. */
  dateVerificationAppareil?: string;
  // Questionnaire ciblé (flux A, étape 2) : contexte apporté par le client,
  // exploité par le juriste lors de la validation humaine.
  paiementDejaFait?: boolean;
  vehiculeCede?: boolean;
  vehiculeVole?: boolean;
  conducteurDifferent?: boolean;
  // Débit différé du crédit (« paiement déjà signalé ») : `false` = analysé
  // sans débit, en attente de la validation juriste ; `true` = débité à la
  // validation. Absent = flux historique (débit à l'analyse, ou jamais débité).
  creditConsome?: boolean;
  // Questionnaire dynamique (registre `questions.ts`, écrit par `lireReponses`)
  // — contexte juriste + preuves externes, jamais un fondement à lui seul.
  stationnementPanneau?: boolean;
  stationnementGene?: boolean;
  stationnementTicket?: boolean;
  stationnementLieu?: boolean;
  // Lot R3 (2026-10-11) — questions amende : cliché ambigu / marquage effacé
  // (contexte juriste pour `faille-photo-illisible` /
  // `faille-stationnement-panneau`, jamais un fondement à lui seul).
  clicheDeuxVehicules?: boolean;
  marquageEfface?: boolean;
  suspNotifIrreguliere?: boolean;
  suspDelaiNotification?: boolean;
  suspMotifsAbsents?: boolean;
  suspObservations?: boolean;
  suspEthylometreCarnet?: boolean;
  suspSecondSouffle?: boolean;
  suspRefereEngage?: boolean;
  // Pack 3F/48SI — questions dérivées des failles (registre `questions.ts`).
  suspSignataireNonPrefet?: boolean;
  suspPrecedentsNonRecapitules?: boolean;
  suspPointsCumulesJour?: boolean;
  suspStageAvantNotif?: boolean;
  suspSoldeInexact?: boolean;
  // Lot 48N (lettre 48N — stage probatoire, retrait ≥ 3 points).
  suspInfractionContestee?: boolean;
  suspStageDejaSuivi?: boolean;
  suspProbatoireEnCours?: boolean;
  suspRetraitSansNotif?: boolean;
  // Chantier 2 (2026-10-10) — urgence professionnelle (3F/48SI) : capteur de
  // fait pour le référé d'urgence (L. 521-1 CJA). `siret` est le premier
  // champ **texte** du questionnaire (jamais pré-rempli par l'OCR).
  urgencePro?: boolean;
  /** Situation d'urgence principale (radio « Votre urgence », lot R1) —
   * contexte juriste + déclencheur implicite d'`urgencePro` (pack référé),
   * jamais un fondement à lui seul. */
  urgenceSituation?: string;
  siret?: string;
  /** Résultat de la vérification du SIRET auprès de l'API publique
   * (lot 4) — dénomination officielle, adresse, état administratif.
   * `null` = vérification impossible (réseau, introuvable) — jamais inventé. */
  siretInfo?: {
    denomination: string;
    adresse?: string | null;
    etatAdministratif: string;
  } | null;
  /** Résidence difficile d'accès (peu/pas de transport en commun) — capteur
   * de fait pour étayer l'urgence du référé L. 521-1 (lot 5). Déclaratif,
   * aucun fondement automatique (invariant N3). */
  domicileEnclave?: boolean;
  // Pack 3F/48SI (Télérecours Citoyens) — classificateur de document
  // (AMENDE / 3F / 48SI) et champs temporels du pack. Jamais inventés : extrait
  // par libellé (OCR) ou saisis par l'humain ; le moteur ne conclut que si les
  // valeurs existent. Les règles pack ne portent que 3F/48SI (`DocTypeDocument`)
  // : un document classé AMENDE ne déclenche donc jamais une règle de pack.
  docType?: "AMENDE" | "3F" | "48SI" | "48N";
  dateSignatureArrete?: string; // date de signature de l'arrêté / de la 48SI
  heureSignatureArrete?: string;
  /** Cumul de retraits de points le même jour — nombre si l'OCR l'a lu
   * directement, chaîne après passage par `fusionnerPrefill` (les
   * `Record<string, string>` du dépôt stockent tout en texte ; `valeurSuperieure`
   * convertit les deux formes). */
  pointsRetiresMemesDate?: number | string;
  dateStage?: string; // date d'attestation de stage de récupération
  dateNotification?: string; // date de notification de la décision 48SI
  // OCR v2 (lots N1+N2) : classification documentaire + contrat à 4 sections.
  // `categorie` est écrite par les regex seulement si le texte est reconnu
  // (jamais INCONNU côté regex) ; `doc_v2` conserve la structure d'origine du
  // provider. Les clés plates (neph, libelleInfraction, dateEmission,
  // soldePoints, pointsEncourus) sont le miroir exploitable par les règles —
  // miroir assuré par `aplatirDocV2` + alignement par `alignerDocType`.
  categorie?: CategorieDocument;
  doc_v2?: DocV2;
  /** Nature de l'infraction reconnue (LOT A4) — miroir plat de `doc_v2`. */
  natureInfraction?: NatureInfraction;
  /** Nature de la mesure sur le permis reconnue (LOT A4). */
  natureMesure?: NatureMesure;
  // Phase B — FPS (forfait de post-stationnement) : capteurs de fait pour le
  // RAPO, transmis au juriste — jamais un fondement automatique.
  dateNotifFps?: string;
  organismeFps?: string;
  numAvisFps?: string;
  faitsFps?: string;
  redevancePayeeFps?: boolean;
  vehiculeVenduVoleFps?: boolean;
  carteMobiliteFps?: boolean;
  abonnementResidentFps?: boolean;
  signalisationFps?: boolean;
  horodateurFps?: boolean;
  adresseFps?: boolean;
  majorationFps?: boolean;
  zoneTarifFps?: boolean;
  delaisFps?: boolean;
  mentionsAvisFps?: boolean;
  erreurPlaqueFps?: boolean;
  neph?: string;
  libelleInfraction?: string;
  dateEmission?: string;
  /** Nombre (provider) ou chaîne (après `fusionnerPrefill`) — comme
   * `pointsRetiresMemesDate`, `valeurSuperieure` lit les deux formes. */
  soldePoints?: number | string;
  pointsEncourus?: number | string;
  mesure?: Mesure;
  // Référé-suspension (art. L. 521-1 CJA) — **noms identiques aux variables
  // du template** (`{metier}`, `{entreprise}`, `{risque_licenciement}`) : un
  // renommage en `urgence*` casserait `remplirTemplate` (jamais de copie
  // intermédiaire). Saisie formulaire, jamais inventés.
  metier?: string;
  entreprise?: string;
  risque_licenciement?: string;
};

/**
 * Ids calibrés = les 4 failles AMENDE seedées et validées (`FAILLES.md` §A).
 * Synchronisation stricte avec `prisma/seed.ts` — un id absent de la base ne
 * peut être ni détecté ni scoré « calibré » (audit lot 5 : les 6 ids
 * fantômes « questionnaire » — travaux/meteo/cession/conducteur/paiement/
 * adresse — n'existaient en base sur aucun environnement ; leur déclenchement
 * passe par `reglesDetection` des failles réelles, jamais par un id inventé).
 */
export const FAILLE_IDS = {
  prescription: "faille-prescription-1-an",
  mentions: "faille-mentions-obligatoires",
  erreurPlaque: "faille-erreur-plaque",
  etalonnage: "faille-certificat-etalonnage",
} as const;

export function datePrescrite(datePv?: string): boolean {
  if (!datePv) return false;
  const d = new Date(`${datePv}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  // ⚠️ À CONFIRMER PAR LE JURISTE (B11) : la prescription de l'action publique
  // (art. 9 CPP) court de l'infraction jusqu'à la **notification** de l'avis,
  // pas jusqu'à aujourd'hui. `datePv` est la date de l'infraction ; la date de
  // notification n'est pas extraite par l'OCR. Le déclencheur ci-dessous est
  // donc un proxy (infraction → maintenant) : il peut produire un faux positif
  // si l'infraction date de plus d'un an mais que l'avis a été notifié dans
  // l'année. À corriger dès qu'une date de notification fiable est disponible.
  return Date.now() - d.getTime() > 365 * 24 * 3600 * 1000;
}

/**
 * Délai réglementaire de contestation : 45 jours pour une amende forfaitaire,
 * 2 mois pour un recours gracieux de suspension de permis — jours **francs**
 * (le jour du PV n'est pas compté), reporté au prochain jour ouvrable s'il
 * expire un week-end ou un jour férié (`src/lib/delais.ts`).
 * Retourne null si la date du PV est absente ou invalide.
 */
export function dateLimitePv(
  datePv?: string,
  type?: string,
): Date | null {
  if (!datePv) return null;
  const d = new Date(`${datePv}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  if (type === "SUSPENSION") {
    return reporterJourOuvrable(ajouterMoisFrancs(d, 2));
  }
  if (type === "AMENDE_MAJOREE") {
    // RÈGLE À CONFIRMER PAR LE JURISTE : 30 jours pour contester une majoration.
    return reporterJourOuvrable(ajouterJoursFrances(d, 30));
  }
  if (type === "FPS") {
    // Art. R. 2333-120-13 CGCT : 1 mois à compter de la notification.
    return reporterJourOuvrable(ajouterMoisFrancs(d, 1));
  }
  return reporterJourOuvrable(ajouterJoursFrances(d, 45));
}

export function joursRestants(dateLimite?: Date | null): number {
  if (!dateLimite) return 0;
  const restant = Math.floor(
    (dateLimite.getTime() - Date.now()) / (24 * 3600 * 1000),
  );
  return restant + 0; // normalise -0 → 0
}

/**
 * Un radar doit disposer d'un certificat d'étalonnage valide le jour de
 * l'infraction. Si le certificat était expiré, la contravention est
 * contestable (faille "certificat d'étalonnage").
 */
export function etalonnageExpire(
  dateExpiration?: Date | string | null,
  datePv?: string,
): boolean {
  if (!dateExpiration || !datePv) return false;
  const exp = new Date(dateExpiration);
  const pv = new Date(`${datePv}T00:00:00Z`);
  if (Number.isNaN(exp.getTime()) || Number.isNaN(pv.getTime())) return false;
  return pv.getTime() > exp.getTime();
}

/**
 * Marge technique réglementaire d'un cinémomètre (arrêté du 4 juin 2009,
 * art. 14-15) : −5 km/h si la vitesse mesurée est < 100 km/h, −5 % (arrondi
 * à l'entier le plus proche) si elle est ≥ 100 km/h. La vitesse retenue par
 * l'administration doit être mesurée − marge ; à défaut, la contravention est
 * contestable.
 */
export function margeTechniqueVitesse(valeurMesuree: number): number {
  return valeurMesuree < 100 ? 5 : Math.ceil(valeurMesuree * 0.05);
}

/**
 * Marge d'erreur d'un éthylomètre (art. 15 de l'arrêté du 8 juillet 2003) :
 * 8 % de la valeur mesurée, ou marge fixe minimale quand le taux est bas.
 * La marge fixe réglementaire est 0,032 g/L (sang) / 0,016 mg/L (air expiré) ;
 * le pivot 0,40 g/L / 0,20 mg/L est le point de bascule arithmétique où 8 %
 * dépasse la marge fixe (0,032 / 0,08 = 0,40 ; 0,016 / 0,08 = 0,20) — ce ne
 * sont PAS les seuils légaux d'infraction (délit : 0,40 mg/L air / 0,80 g/L
 * sang ; contravention : 0,25 mg/L / 0,50 g/L ; probatoire : 0,10 mg/L /
 * 0,20 g/L). Le taux retenu par l'administration doit être mesuré − marge ;
 * à défaut, la suspension est annulable (CE 14 févr. 2018 n° 407914).
 */
export function margeEthylometre(
  valeurMesuree: number,
  unite: "mg/L" | "g/L",
): number {
  if (unite === "g/L") {
    return valeurMesuree <= 0.4 ? 0.032 : Math.round(valeurMesuree * 0.08 * 1000) / 1000;
  }
  return valeurMesuree <= 0.2 ? 0.016 : Math.round(valeurMesuree * 0.08 * 1000) / 1000;
}

/**
 * Marge d'erreur d'un éthylomètre à un **seuil explicite** (art. 15 de
 * l'arrêté du 8 juillet 2003) : 8 % de la valeur mesurée, ou marge fixe
 * `seuil × 0,08` sous le seuil. Généralise `margeEthylometre` (pivots 0,40 g/L
 * / 0,20 mg/L = seuils par défaut) à tout seuil — ex. 0,20 g/L du nouveau
 * conducteur (R. 234-1 CR). Ne dépend jamais de `retenu`.
 */
export function margeEthylometreSeuil(
  valeurMesuree: number,
  _unite: "mg/L" | "g/L",
  seuil: number,
): number {
  if (valeurMesuree <= seuil) return Math.round(seuil * 0.08 * 1000) / 1000;
  return Math.round(valeurMesuree * 0.08 * 1000) / 1000;
}

/** Comparaison des marges avec tolérance d'arrondi (float 3 décimales) :
 * la marge n'est réellement déduite que si (mesurée − retenue) ≥ marge. */
export function margeNonDeduite(
  mesure: { valeur: number; retenu?: number; unite: "mg/L" | "g/L" | "km/h" },
  marge: number,
): boolean {
  if (typeof mesure.retenu !== "number") return false;
  const deduite = Math.round((mesure.valeur - mesure.retenu) * 1000) / 1000;
  return deduite < marge - 1e-9;
}

/** Date « yyyy-mm-dd » ou « dd/mm/yyyy » → Date UTC à minuit ; null si
 * illisible (jamais de date fabriquée). */
function versDateUtc(valeur: string): Date | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valeur.trim());
  const fr = iso
    ? null
    : /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/.exec(valeur.trim());
  const isoFinal = iso
    ? `${iso[1]}-${iso[2]}-${iso[3]}`
    : fr
      ? `${fr[3]}-${fr[2].padStart(2, "0")}-${fr[1].padStart(2, "0")}`
      : null;
  if (!isoFinal) return null;
  const d = new Date(`${isoFinal}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Échéance de la vérification périodique d'un cinémomètre : date de
 * vérification **+1 an** (vérification annuelle obligatoire), sauf exception
 * des postes fixes — les 2 premières vérifications suivant la mise en service
 * peuvent être espacées de 2 ans (arrêté du 4 juin 2009) : on applique alors
 * +2 ans quand la date d'installation (liste officielle data.gouv.fr) est
 * connue et que la vérification lue a lieu dans les 26 mois de cette
 * installation. Retourne null si une date est absente ou illisible.
 */
export function echeanceVerificationRadar(
  dateVerification?: string | null,
  dateInstallation?: string | null,
): Date | null {
  const verif = dateVerification ? versDateUtc(dateVerification) : null;
  if (!verif) return null;
  const echeance = new Date(verif);
  echeance.setUTCFullYear(echeance.getUTCFullYear() + 1);
  if (dateInstallation) {
    const inst = versDateUtc(dateInstallation.slice(0, 10));
    if (inst) {
      const moisEcoules =
        (verif.getTime() - inst.getTime()) / (30 * 24 * 3600 * 1000);
      if (moisEcoules >= 0 && moisEcoules <= 26) {
        echeance.setUTCFullYear(echeance.getUTCFullYear() + 1);
      }
    }
  }
  return echeance;
}

/** Rafales (km/h) à partir desquelles le résumé météo est retenu : seuil
 * opérationnel d'aide à la décision, pas un seuil juridique. */
const RAFales_KMH_RETENUES = 70;

/**
 * Conditions météo « défavorables » au sens de la faille visibilité : pluie,
 * bruine, neige, brouillard, verglas, grêle, orage ou tempête — ou, à défaut
 * d'un mot-clé, des rafales fortes (`Rafales: 75 km/h`). Règle partagée par le
 * moteur (détection) et les preuves (une preuve météo n'est versée que si elle
 * caractérise réellement cette faille — jamais une simple journée clémente).
 */
export function meteoDefavorable(conditions?: string | null): boolean {
  if (!conditions) return false;
  const texte = String(conditions);
  if (/pluie|bruine|neige|brouillard|verglas|grêle|orage|tempête/i.test(texte)) {
    return true;
  }
  const rafales = texte.match(/rafales:\s*(\d+)/i);
  return !!rafales && Number(rafales[1]) >= RAFales_KMH_RETENUES;
}

export function detecterFaille(
  data: ExtractedData,
  failles: { id: string }[],
  contexte?: { dateExpirationEtalonnage?: Date | string | null },
): { id: string } | null {
  const premier = detecterFailles(data, null, failles, contexte)[0];
  return premier ? { id: premier } : null;
}

/**
 * Règles de détection automatique d'une faille (base juridique auto-alimentée).
 * Évaluées sur les données extraites (OCR + saisie humaine) et sur le texte
 * brut scanné du PV/lettre (Dossier.pvTexte).
 */
export type RegleDetection =
  | { type: "champAbsent"; champ: string }
  | { type: "datePrescrite" }
  | { type: "plaqueIncorrecte" }
  | { type: "etalonnageExpire" }
  | { type: "travauxPresents" }
  | { type: "meteoDefavorable" }
  | { type: "vehiculeCede" }
  | { type: "vehiculeVole" }
  | { type: "conducteurDifferent" }
  | { type: "paiementDejaFait" }
  | { type: "adresseIncorrecte" }
  | { type: "texteContient"; motif: string }
  | { type: "texteAbsent"; motif: string }
  // --- Pack 3F/48SI (types **additifs** — les types ci-dessus sont intacts) ---
  /** Délai horodaté dépassé entre deux événements du document
   * (ex. contrôle → signature de l'arrêté : 72 h / 120 h — L. 224-2 CR).
   * N'exige les deux horodatages que si présents : jamais de contexte fabriqué. */
  | {
      type: "delaiDepasse";
      limiteHeures: number;
      /** Sous-condition sur une donnée extraite (ex. motif « vitesse » → 72 h,
       * « alcool » → 120 h) ; sans `siChamp`, la règle s'applique toujours. */
      siChamp?: { champ: string; valeur: string };
    }
  /** Deux dates extraites, l'une strictement antérieure à l'autre
   * (ex. stage effectué avant la notification 48SI). */
  | { type: "datePrealable"; champ: string; reference: string }
  /** Valeur numérique extraite strictement supérieure à un seuil
   * (ex. cumul de retraits de points le même jour > 8 — L. 223-2/R. 223-2 CR). */
  | { type: "valeurSuperieure"; champ: string; seuil: number }
  // --- Chantier 1 (2026-10-10) : marges arithmétiques — plus de repérage par
  // mot-clé : le moteur déduit lui-même la marge réglementaire et compare la
  // valeur retenue par l'administration. N'exige que `mesure.valeur` ET
  // `mesure.retenu` (jamais de contexte fabriqué).
  /** Marge technique du cinémomètre non déduite (vitesse) — arrêté 4 juin
   * 2009 art. 14-15 : −5 km/h sous 100 km/h, −5 % au-delà (arrondi entier).
   * Faille si (mesurée − retenue) < marge, sur document AMENDE. */
  | { type: "margeTechniqueVitesse" }
  /** Marge d'erreur de l'éthylomètre non déduite (alcoolémie par air expiré)
   * — art. 15 arrêté 8 juillet 2003 : 8 % de la valeur mesurée, ou marge
   * fixe 0,032 g/L (0,016 mg/L) sous les seuils 0,40 g/L / 0,20 mg/L.
   * Faille si (mesurée − retenue) < marge. */
  | { type: "margeEthylometre" }
  // --- P3 (2026-10-10) : seuil alcool 0,2 g/L du nouveau conducteur
  // (R. 234-1 CR). Pour un conducteur ayant > 3 ans de permis le seuil est
  // 0,5 g/L : une alcoolémie de 0,2-0,5 g/L n'est alors AUCUNE infraction.
  // Tout PV s'appuyant sur 0,2-0,5 g/L a donc nécessairement visé un nouveau
  // conducteur (seuil 0,2) — le moteur raisonne sur la plage de valeur, sans
  // questionnaire (invariant N3).
  /** Marge d'erreur non déduite à un **seuil explicite** : la valeur mesurée,
   * déduction faite de la marge art. 15 (8 %), retombe sous le seuil → le
   * dépassement allégué n'est pas caractérisé (ex. 0,21 g/L → 0,193 < 0,20).
   * N'exige que `mesure.valeur` (jamais `retenu`). */
  | { type: "margeEthylometreSeuil"; seuil: number }
  /** Alcoolémie mesurée dans une plage donnée (ex. ]0,20 ; 0,50] g/L = bande
   * du nouveau conducteur : seuil 0,20 applicable, sous le seuil général
   * 0,50). `unite` optionnel cloisonne l'unité (jamais de faux positif mg/L).
   * N'exige que `mesure.valeur`. */
  | { type: "valeurPlageMesure"; min: number; max: number; unite?: "g/L" | "mg/L" }
  // --- Veille 2.0 (types additifs — les types ci-dessus sont intacts) ---
  // Déclencheurs mappés depuis les questions dynamiques du catalogue
  // (`questionsDynamiques` → `reglesDetectionPourQuestions`) : la règle lit
  // une **réponse** du questionnaire (fait déclaré), jamais un fondement.
  /** Case cochée = vraie (déclencheur `TRUE` d'une question BOOLEAN). */
  | { type: "reponseVrai"; champ: string }
  /** Case non cochée / fausse (déclencheur `FALSE`) — s'applique à tous les
   * dossiers n'ayant pas répondu : l'admin valide ce périmètre en connaissance. */
  | { type: "reponseFausse"; champ: string }
  /** Champ texte renseigné non vide (déclencheur `TEXT_PRESENT`). */
  | { type: "reponseTexte"; champ: string }
  /** Composition ET (les règles d'une même faille sont sinon en OU). */
  | { type: "et"; regles: RegleDetection[] };

/** Garde de cloisonnement : une règle portant `docType` ne matche que si le
 * document a été classé du même type (3F ≠ 48SI) — jamais de candidature
 * croisée. */
export type DocTypeDocument = "3F" | "48SI";

export type FailleDetectable = {
  id: string;
  reglesDetection?: RegleDetection[] | null;
  /** Force juridique (FORTE/MOYENNE/FAIBLE) — plafonne le score. Absente = neutre. */
  force?: string | null;
};

// Ordre de priorité de restitution des candidates (les 4 failles seedées) :
// prescription > erreur de plaque > étalonnage > mentions.
const PRIORITE_DETECTION = [
  FAILLE_IDS.prescription,
  FAILLE_IDS.erreurPlaque,
  FAILLE_IDS.etalonnage,
  FAILLE_IDS.mentions,
];

// Ordre du pack 3F/48SI : évalué **après** les 4 failles calibrées (jamais de
// régression AMENDE) et avant les autres failles SUSPENSION du catalogue —
// la première candidate reste la principale retenue.
const PRIORITE_PACK: string[] = [
  "faille-3f-delai-retention",
  "faille-3f-incompetence",
  "faille-3f-defaut-motivation",
  "faille-48si-defaut-info",
  "faille-48si-plafond-8pts",
  "faille-48si-stage-avant-notification",
];

/**
 * Retourne les ids de TOUTES les failles candidates (dans l'ordre de
 * priorité). Une faille est candidate si l'une au moins de ses règles matche
 * (sémantique OU). Sans règles explicites, on retombe sur les prédicats
 * hérités pour les 4 failles connues ; une faille inconnue sans règle n'est
 * jamais détectée seule.
 */
export function detecterFailles(
  data: ExtractedData,
  texte: string | null | undefined,
  failles: FailleDetectable[],
  contexte?: { dateExpirationEtalonnage?: Date | string | null },
): string[] {
  const byId = new Map(failles.map((f) => [f.id, f]));
  const connues = [...PRIORITE_DETECTION, ...PRIORITE_PACK].filter((id) =>
    byId.has(id),
  );
  const autres = failles
    .filter(
      (f) =>
        !PRIORITE_DETECTION.includes(
          f.id as (typeof PRIORITE_DETECTION)[number],
        ) && !PRIORITE_PACK.includes(f.id),
    )
    .map((f) => f.id);

  const candidates: string[] = [];
  for (const id of [...connues, ...autres]) {
    const faille = byId.get(id);
    if (faille && reglesMatchent(faille, data, texte, contexte)) {
      candidates.push(id);
    }
  }
  return candidates;
}

function reglesMatchent(
  faille: FailleDetectable,
  data: ExtractedData,
  texte: string | null | undefined,
  contexte?: { dateExpirationEtalonnage?: Date | string | null },
): boolean {
  if (faille.reglesDetection && faille.reglesDetection.length > 0) {
    return faille.reglesDetection.some((regle) =>
      evalRegle(regle, data, texte, contexte),
    );
  }
  return predicatHerite(faille.id, data, texte, contexte);
}

function evalRegle(
  regle: RegleDetection,
  data: ExtractedData,
  texte: string | null | undefined,
  contexte?: { dateExpirationEtalonnage?: Date | string | null },
): boolean {
  // Garde de docType : une règle réservée au 3F (ou au 48SI) ne matche jamais
  // sur un document de l'autre type — cloisonnement strict du pack.
  const docTypeRegle = (regle as { docType?: DocTypeDocument }).docType;
  // Ne bloque que si le docType est connu ET différent. Une valeur absente
  // (score direct, formulaire) laisse passer : les autres règles trancheront.
  if (docTypeRegle && data.docType != null && data.docType !== docTypeRegle) return false;
  // Garde de voieProcedure : une règle réservée au FPS ne matche jamais sur une
  // amende classique (anti-faux-positif, ex: « majoré » dans un PV ANTAI).
  const voieProcRegle = (regle as { voieProcedure?: string }).voieProcedure;
  if (voieProcRegle && data.voieProcedure != null && data.voieProcedure !== voieProcRegle) return false;
  switch (regle.type) {
    case "champAbsent": {
      const valeur = (data as Record<string, unknown>)[regle.champ];
      return valeur == null || valeur === "";
    }
    case "datePrescrite":
      return datePrescrite(data.date);
    case "plaqueIncorrecte":
      return data.plaqueIncorrecte === true;
    case "etalonnageExpire":
      return (
        !!contexte?.dateExpirationEtalonnage &&
        etalonnageExpire(contexte.dateExpirationEtalonnage, data.date)
      );
    case "travauxPresents":
      return (data as Record<string, unknown>).travaux_présents === true || (data as Record<string, unknown>).travaux === true;
    case "meteoDefavorable":
      return meteoDefavorable(
        (data as Record<string, unknown>).conditions_meteo as string | undefined,
      );
    case "vehiculeCede":
      return (data as Record<string, unknown>).vehiculeCede === true;
    case "vehiculeVole":
      return (data as Record<string, unknown>).vehiculeVole === true;
    case "conducteurDifferent":
      return (data as Record<string, unknown>).conducteurDifferent === true;
    case "paiementDejaFait":
      return (data as Record<string, unknown>).paiementDejaFait === true;
    case "adresseIncorrecte":
      return (data as Record<string, unknown>).adresseIncorrecte === true;
    case "texteContient":
      return (
        !!texte && texte.toLowerCase().includes(regle.motif.toLowerCase())
      );
    case "texteAbsent":
      // Anti-faux-positif : l'absence d'une mention ne déclenche que si le
      // texte ressemble réellement à un PV/lettre (données extraites ou mots
      // clés) — un texte arbitraire ne doit pas matcher « mention absente ».
      return (
        !!texte &&
        texteDePv(texte, data) &&
        !texte.toLowerCase().includes(regle.motif.toLowerCase())
      );
    case "delaiDepasse": {
      if (regle.siChamp) {
        const brut = (data as Record<string, unknown>)[regle.siChamp.champ];
        const valeur = brut == null ? "" : String(brut);
        if (!valeur.toLowerCase().includes(regle.siChamp.valeur.toLowerCase())) {
          return false;
        }
      }
      const debut = horodatage(data.date, data.heure);
      const fin = horodatage(data.dateSignatureArrete, data.heureSignatureArrete);
      if (!debut || !fin) return false;
      const heures = (fin.getTime() - debut.getTime()) / 3_600_000;
      return heures > regle.limiteHeures;
    }
    case "datePrealable": {
      const a = champEnDate(data, regle.champ);
      const b = champEnDate(data, regle.reference);
      if (!a || !b) return false;
      return a.getTime() < b.getTime();
    }
    case "valeurSuperieure": {
      const brut = (data as Record<string, unknown>)[regle.champ];
      const n =
        typeof brut === "number"
          ? brut
          : brut == null || brut === ""
            ? Number.NaN
            : Number(String(brut).replace(",", "."));
      return Number.isFinite(n) && n > regle.seuil;
    }
    case "margeTechniqueVitesse": {
      // Cloisonnement : jamais sur un document de suspension (3F/48SI).
      if (data.docType === "3F" || data.docType === "48SI") return false;
      const m = data.mesure;
      if (!m || m.unite !== "km/h") return false;
      if (!Number.isFinite(m.valeur) || typeof m.retenu !== "number") return false;
      return margeNonDeduite(m, margeTechniqueVitesse(m.valeur));
    }
    case "margeEthylometre": {
      const m = data.mesure;
      if (!m || (m.unite !== "mg/L" && m.unite !== "g/L")) return false;
      if (!Number.isFinite(m.valeur) || typeof m.retenu !== "number") return false;
      return margeNonDeduite(m, margeEthylometre(m.valeur, m.unite));
    }
    case "margeEthylometreSeuil": {
      const m = data.mesure;
      if (!m || (m.unite !== "mg/L" && m.unite !== "g/L")) return false;
      if (!Number.isFinite(m.valeur)) return false;
      // Dépassement allégué au seuil ET marge le ramenant sous le seuil.
      const marge = margeEthylometreSeuil(m.valeur, m.unite, regle.seuil);
      return m.valeur > regle.seuil && m.valeur - marge < regle.seuil;
    }
    case "valeurPlageMesure": {
      const m = data.mesure;
      if (!m || !Number.isFinite(m.valeur)) return false;
      if (regle.unite && m.unite !== regle.unite) return false;
      return m.valeur > regle.min && m.valeur <= regle.max;
    }
    // --- Veille 2.0 : déclencheurs de questions dynamiques du catalogue ---
    case "reponseVrai": {
      return (data as Record<string, unknown>)[regle.champ] === true;
    }
    case "reponseFausse": {
      // Case non cochée = absente en base (jamais `false` écrit) : l'absence
      // vaut « réponse non » — périmètre large assumé, validé par l'admin.
      const v = (data as Record<string, unknown>)[regle.champ];
      return v == null || v === "" || v === false;
    }
    case "reponseTexte": {
      const v = (data as Record<string, unknown>)[regle.champ];
      return typeof v === "string" && v.trim().length > 0;
    }
    case "et":
      return regle.regles.every((r) => evalRegle(r, data, texte, contexte));
  }
}

/** Date ISO/fr + heure optionnelle (« 14:30 », « 8h05 ») → Date UTC ;
 * null si la date est absente ou illisible (jamais d'horodatage fabriqué). */
function horodatage(
  date: string | undefined,
  heure: string | undefined,
): Date | null {
  const base = date ? versDateUtc(date) : null;
  if (!base) return null;
  const h = heure ? /^(\d{1,2})[:hH]?(\d{2})/.exec(heure.trim()) : null;
  if (h) {
    const heures = Number(h[1]);
    const minutes = Number(h[2]);
    if (heures <= 23 && minutes <= 59) {
      base.setUTCHours(heures, minutes, 0, 0);
    }
  }
  return base;
}

/** Valeur de champ lue comme date (yyyy-mm-dd ou dd/mm/yyyy) → UTC. */
function champEnDate(data: ExtractedData, champ: string): Date | null {
  const brut = (data as Record<string, unknown>)[champ];
  if (brut == null || brut === "") return null;
  return versDateUtc(String(brut));
}

/** Le texte ressemble-t-il à un avis/lettre de PV ? (anti-faux-positifs). */
function texteDePv(texte: string, data: ExtractedData): boolean {
  if (data.num_pv || data.plaque || data.date) return true;
  return /(contravention|suspension|amende|avis|d[eé]cision|infraction|pv\b|n[°o]\s?\d)/i.test(
    texte,
  );
}

// Prédicats hérités — chaque question du questionnaire mappe immédiatement à une faille
function predicatHerite(
  id: string,
  data: ExtractedData,
  _texte: string | null | undefined,
  contexte?: { dateExpirationEtalonnage?: Date | string | null },
): boolean {
  const d = data as Record<string, unknown>;
  switch (id) {
    case FAILLE_IDS.prescription:
      return datePrescrite(data.date);
    case FAILLE_IDS.erreurPlaque:
      return data.plaqueIncorrecte === true;
    case FAILLE_IDS.mentions:
      return !data.numTelePaiement || !data.cle || d.adresseIncorrecte === true;
    case FAILLE_IDS.etalonnage:
      return !!contexte?.dateExpirationEtalonnage && etalonnageExpire(contexte.dateExpirationEtalonnage, data.date);
    default:
      return false;
  }
}

/**
 * Remplit les variables `{...}` d'un template avec les données extraites.
 * Une date ISO (`AAAA-MM-JJ`) est écrite en toutes lettres (qualité rédaction
 * française) ; une variable non renseignée est retirée proprement (avec son
 * éventuel déterminant « n° » précédent) pour ne jamais laisser `{x}` brut
 * dans une lettre.
 */
export function remplirTemplate(
  template: string,
  data: ExtractedData,
): string {
  const rempli = template.replace(/\{(\w+)\}/g, (match, key: string) => {
    const value = (data as Record<string, string | boolean | undefined>)[key];
    if (value === undefined || value === null) return match;
    const dateFr = typeof value === "string" ? formaterDateFr(value) : "";
    return dateFr || String(value);
  });
  return nettoyerLettre(rempli);
}

/**
 * Nettoyage rédactionnel final d'une lettre : supprime les variables
 * `{...}` encore non renseignées et les artefacts laissés derrière elles
 * (« n° », espaces, doublons de ponctuation). Ne supprime jamais du texte
 * juridique — aucune invention.
 */
export function nettoyerLettre(texte: string): string {
  return texte
    .replace(/\{[\w-]+\}/g, "")
    .replace(/\bn°\s*([,.])/g, "$1")
    .replace(/\bn°\s+(?=\.|,|$)/g, "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/\s+([,.])/g, "$1")
    .replace(/[ \t]+([:;!?])/g, " $1")
    .replace(/\n{3,}/g, "\n\n")
    .replace(/^\s+|\s+$/g, "");
}

export type FailleLettre = {
  id: string;
  titreFaille: string;
  articleLoi: string;
  templateLettre: string;
};

/**
 * Lettre de contestation multi-arguments : fond toutes les failles
 * détectées/confirmées en une seule lettre fluide, rédigée comme un courrier
 * professionnel — identification une seule fois, puis chacun des arguments
 * s'enchaîne paragraphiquement (aucune étiquette « Argument n° 1, 2… », aucun
 * sous-titre), et une seule conclusion finale portant la demande. Seules les
 * sources validées par l'admin sont utilisées — les modèles `templateLettre`
 * tels quels, jamais de texte inventé.
 *
 * Une seule faille → comportement identique à remplirTemplate (aucune
 * régression sur les lettres existantes).
 */
export function remplirLettreMulti(
  failles: FailleLettre[],
  data: ExtractedData,
): string | null {
  if (!failles || failles.length === 0) return null;
  if (failles.length === 1) {
    return remplirTemplate(failles[0].templateLettre, data);
  }

  const decouper = (corps: string) =>
    corps
      .split(/\n\s*\n/)
      .map((p) => p.trim())
      .filter(Boolean);

  // Paragraphe purement conclusif (demande finale) : il ne doit apparaître
  // qu'une seule fois, en clôture de la lettre. Les paragraphes d'argumentation
  // qui se terminent par une demande (ex. « … et m'exonérer du paiement »)
  // restent intégrés au corps, sans être dupliqués en conclusion.
  const estConclusionSeule = (p: string) =>
    /^\s*(En conséquence,|Cette contestation est dès lors fondée|Par conséquent,|Je vous demande en conséquence|Je vous prie dès lors)/i.test(
      p,
    );
  const estIdentification = (p: string) => /^\s*Je soussigné/i.test(p);

  const blocs: string[] = [];
  let conclusionFinale: string | null = null;

  failles.forEach((faille, i) => {
    const paragraphes = decouper(remplirTemplate(faille.templateLettre, data));
    const corps = paragraphes.filter((p) => !estConclusionSeule(p));
    const conclusionSeule = paragraphes.find(estConclusionSeule) ?? null;
    if (!conclusionFinale && conclusionSeule) conclusionFinale = conclusionSeule;

    if (i === 0) {
      // La première faille porte l'identification complète + son argumentation.
      blocs.push(...corps);
      return;
    }
    // Les suivantes ne répètent ni l'identification (premier paragraphe), ni
    // la conclusion. Seule l'argumentation propre est conservée ; une section
    // ne doit jamais être vidée (faille monopharagraphique → texte entier).
    const premiere = paragraphes[0];
    const sansIdentification = estIdentification(premiere)
      ? corps.slice(1)
      : corps;
    const sansConclusion = sansIdentification.filter(
      (p) => p !== conclusionSeule,
    );
    const conserve = sansConclusion.length > 0 ? sansConclusion : sansIdentification;
    if (conserve.some((p) => p)) blocs.push(...conserve);
  });

  if (conclusionFinale) blocs.push(conclusionFinale);
  return blocs.join("\n\n");
}

/**
 * Failles dont la confiance a été calibrée juridiquement (base de 100 >= 1 règle
 * corroborante). Toute autre faille reste « à analyser » : une règle unique qui
 * matche prouve au mieux que la faille est CANDIDATE, pas qu'elle aboutira.
 * L'identifiant est la clé de calibration — l'ajouter ici est un acte
 * juridique (validation juriste), jamais une conséquence technique.
 */
const FAILLES_CALIBREES = new Set<string>(Object.values(FAILLE_IDS));

/** Plafond d'un score non calibré : on dit « à analyser », jamais « réussi ». */
export const SCORE_NON_CALIBRE = 45;

/** Plafond de score par force juridique (FORTE/MOYENNE/FAIBLE) — cf. `force-faille.ts`. */
export const PLAFOND_PAR_FORCE: Record<string, number> = {
  FORTE: 88,
  MOYENNE: 65,
  FAIBLE: 45,
};

/** Un dossier n'est « solide » qu'avec au moins deux règles corroborantes. */
export const SEUIL_SOLIDE = 2;

/**
 * Score d'une faille — pondéré par faille + preuves + questionnaire.
 *
 * IMPORTANT — ce score n'est PAS une probabilité de succès. Il mesure la
 * corroboration documentaire d'un motif. Un dossier contesté peut être rejeté
 * malgré un score élevé : l'OMP dispose d'un large pouvoir d'appréciation.
 *
 * `calibree` distingue les failles validées par un juriste des failles de
 * catalogue : une règle unique qui matche sur une faille non calibrée plafonne
 * à SCORE_NON_CALIBRE, car une seule condition remplie ne prouve pas le motif.
 *
 * Retourne null si non candidate. Ne constitue pas un avis juridique.
 */
export function scoreFaille(
  faille: FailleDetectable,
  data: ExtractedData,
  texte: string | null | undefined,
  contexte?: { dateExpirationEtalonnage?: Date | string | null },
): { matchees: number; total: number; score: number; calibree: boolean } | null {
  const regles = faille.reglesDetection ?? [];
  let matchees = 0;
  let total = 0;
  if (regles.length > 0) {
    for (const regle of regles) {
      total += 1;
      if (evalRegle(regle, data, texte, contexte)) matchees += 1;
    }
  } else {
    total = 1;
    if (predicatHerite(faille.id, data, texte, contexte)) matchees = 1;
  }
  if (matchees === 0) return null;
  const calibree = FAILLES_CALIBREES.has(faille.id);
  let base = Math.round((matchees / total) * 100);

  // Pondération pointue par faille + preuves + questionnaire
  const d = data as Record<string, unknown>;
  let bonus = 0;
  let malus = 0;

  switch (faille.id) {
    case FAILLE_IDS.prescription:
      base = 88;
      if (texte && /prescription|délai/i.test(texte)) bonus += 7;
      break;
    case FAILLE_IDS.erreurPlaque:
      base = d.plaqueIncorrecte ? 98 : base;
      if (!d.plaque) malus += 15;
      break;
    case FAILLE_IDS.mentions:
      base = matchees >= 2 ? 92 : 72;
      break;
    case FAILLE_IDS.etalonnage:
      base = 82;
      if (d.preuveEtalonnage || contexte?.dateExpirationEtalonnage) bonus += 13;
      if (d.lieu) bonus += 5;
      break;
    default:
      if (texte && texte.length > 200) bonus += 3;
      break;
  }

  // Bonus de contexte OCR (indépendant des cases cochées) : reste dans le
  // `bonus` plafonné par la force — ce n'est pas un signal de questionnaire.
  if (d.adresse && d.lieu) bonus += 4;
  if (texte && d.adresse && texte.toLowerCase().includes(String(d.adresse).toLowerCase().slice(0, 8))) bonus += 4;

  // Bonus questionnaire global — affine tout scoring (très pointu, chaque réponse fait évoluer)
  // Pondération par pertinence : un bonus n'est appliqué que si la faille a une
  // règle qui référence ce champ (via reponseVrai, reponseFausse, reponseTexte,
  // champAbsent ou tout attribut `champ`).
  // Ces bonus de FAIT DÉCLARÉ s'ajoutent AU-DESSUS du plafond de force (le
  // plafond borne la corroboration du fondement juridique, pas le signal
  // factuel du questionnaire) — c'est ce qui rend le scoring réactif aux cases
  // cochées, sans jamais dépasser 98 (toujours une corroboration, pas une
  // probabilité).
  const aReglePour = (champ: string) =>
    (regles as Record<string, unknown>[]).some(
      (r) =>
        r.champ === champ ||
        r.type === champ ||
        (r as { siChamp?: { champ: string } }).siChamp?.champ === champ,
    );

  let bonusQuestionnaire = 0;
  if (d.vehiculeCede && aReglePour("vehiculeCede")) bonusQuestionnaire += 12;
  if (d.vehiculeVole && aReglePour("vehiculeVole")) bonusQuestionnaire += 10;
  if (d.conducteurDifferent && aReglePour("conducteurDifferent")) bonusQuestionnaire += 9;
  // « Déjà payé » ne majorait plus le score : un paiement n'est pas un
  // argument de contestation (garde-fou « amende déjà payée »).
  // Preuves externes / questionnaire — pondérées par pertinence.
  // aReglePour vérifie r.type === champ — le type de règle (travauxPresents,
  // meteoDefavorable) doit correspondre au champ bonus, pas au nom de champ data.
  if (d.travaux_présents && aReglePour("travauxPresents")) bonusQuestionnaire += 14;
  if (d.conditions_meteo && aReglePour("meteoDefavorable")) bonusQuestionnaire += 10;
  if (d.adresseIncorrecte && aReglePour("adresseIncorrecte")) bonusQuestionnaire += 8;
  // Données OCR globales (adresse/lieu) — pas de champ de règle à vérifier.
  if (d.plaqueIncorrecte && faille.id !== FAILLE_IDS.erreurPlaque) bonusQuestionnaire += 6;

  // Plafond de corroboration — jamais un % de réussite.
  // - faille calibrée (seed, switch ci-dessus) : on respecte la calibration.
  // - faille avec une force juridique (FORTE/MOYENNE/FAIBLE) : plafond dédié.
  // - sinon (non calibrée, force absente) : plafond neutre SCORE_NON_CALIBRE.
  const force = (faille as FailleDetectable).force;
  const plafondForcé =
    force === "FORTE" || force === "MOYENNE" || force === "FAIBLE"
      ? PLAFOND_PAR_FORCE[force]
      : null;
  const plafond = calibree
    ? total >= SEUIL_SOLIDE && matchees < SEUIL_SOLIDE
      ? 60
      : 98
    : plafondForcé ?? SCORE_NON_CALIBRE;
  // Le fondement est plafonné par la force ; le bonus questionnaire s'y ajoute
  // ensuite, borné à 98 (jamais une probabilité de 100 %).
  const scoreFondement = Math.max(0, Math.min(plafond, base + bonus - malus));
  const score = Math.min(98, scoreFondement + bonusQuestionnaire);
  return { matchees, total, score, calibree };
}

/**
 * Bonus de score affiché à côté d'une question du formulaire (transparence).
 * Retourne la valeur du bonus (`+N`) associé au `champ`, ou `null` si la
 * question n'influe pas directement le score de corroboration.
 * Pur et sans effet de bord — reflète les constantes du `scoreFaille`.
 */
export function bonusaQuestion(champ: string): number | null {
  switch (champ) {
    case "vehiculeCede":
      return 12;
    case "vehiculeVole":
      return 10;
    case "conducteurDifferent":
      return 9;
    case "travaux_présents":
      return 14;
    case "conditions_meteo":
      return 10;
    case "adresseIncorrecte":
      return 8;
    default:
      return null;
  }
}

/** Tier de force d'un score de corroboration — honnête, jamais une probabilité. */
export type TierForce = "fort" | "moyen" | "a_verifier";

/**
 * Convertit un score de corroboration en un tier lisible (fort / moyen / à
 * vérifier), pour ne pas présenter un % précis comme une chance de succès.
 * Pur. Seuils alignés sur les plafonds du `scoreFaille`.
 */
export function tierForce(score: number): TierForce {
  if (score >= 85) return "fort";
  if (score >= 60) return "moyen";
  return "a_verifier";
}

/** Libellés français des tiers (affichage client/juriste). */
export const LIBELLES_TIER: Record<TierForce, string> = {
  fort: "Argument fort",
  moyen: "Argument moyen",
  a_verifier: "À vérifier",
};

/**
 * Score global d'un dossier à partir des scores de ses failles candidates,
 * triés par ordre décroissant. Moyenne pondérée des 3 meilleures failles
 * (plus réactive aux réponses du questionnaire : une 3e faille relevée par une
 * case cochée influence le score global). Repli propre : 1 faille → son score,
 * 2 → 0.7/0.3. Reste une MESURE DE CORROBORATION, jamais une probabilité.
 * Pur, testé.
 */
export function calculerScoreGlobal(
  scores: readonly number[],
): number {
  const sorted = [...scores].sort((a, b) => b - a);
  if (sorted.length === 0) return 0;
  if (sorted.length === 1) return sorted[0];
  if (sorted.length === 2) {
    return Math.round(sorted[0] * 0.7 + sorted[1] * 0.3);
  }
  return Math.round(
    sorted[0] * 0.5 + sorted[1] * 0.3 + sorted[2] * 0.2,
  );
}