// Catalogue des fondements juridiques issus de la recherche documentaire sur
// sources publiques (voir FAILLES.md §H). Utilisé par l'auto-alimentation :
// `importerFaillesDepuisSources` (admin) les insère en statut PROPOSEE — le
// moteur ne les utilise JAMAIS tant que l'admin ne les a pas validées (ACTIVE).
//
// Garde-fou : `verifiee` reste false tant qu'un juriste n'a pas confirmé la
// référence sur une source primaire (Judilibre / Legifrance). Une proposition
// avec une jurisprudence non vérifiée doit être écartée à la validation.
//
// Audit du 2026-10-23 : seules les références lues sur une source primaire sont
// conservées (toutes en `verifiee: true`). Les décisions dont le texte contredit
// le principe allégué, et celles introuvables sur les bases officielles, ont été
// RETIRÉES des tableaux `jurisprudence` (et de leurs templates) plutôt que
// résumées de façon approximative.

export type JurisprudenceRef = {
  reference: string; // ex. "Cass. crim., 12 janvier 2026, n° 25-80.412"
  juridiction: string; // "Cour de cassation" | "Conseil d'État" | ...
  date?: string | null; // ISO yyyy-mm-dd (facultatif)
  url?: string | null;
  verifiee: boolean; // confirmée sur source primaire par un juriste
  resume?: string | null; // l'essentiel de la décision, contextualisé (ce qu'elle tranche)
};

export type FailleSourcee = {
  id: string;
  typeInfraction: "AMENDE" | "SUSPENSION";
  titreFaille: string;
  articleLoi: string;
  source: string;
  reglesDetection: unknown[];
  jurisprudence: JurisprudenceRef[];
  templateLettre: string;
  /**
   * 2ᵉ template validé admin (pack 3F/48SI) : requête en **référé-suspension**
   * sur le fondement de l'art. **L. 521-1 du CJA** (suspension d'exécution :
   * urgence + doute sérieux sur la légalité — le L. 521-2 est le référé-liberté).
   * Rendu dans le pack Télérecours aux côtés de la requête au fond ; null pour les failles sans
   * pack. Variables autorisées identiques à `templateLettre` + `{metier}`,
   * `{entreprise}`, `{risque_licenciement}` (urgence, effacées si absentes).
   */
  templateRefere?: string;
  regle: string; // règle dégagée : ce que l'article + la jurisprudence imposent
  /**
   * Proposition encore incomplète : `articleLoi` et `templateLettre` sont
   * volontairement vides — **bloquant pour l'activation** (`validerPropositionFaille`
   * refuse une faille sans article ni template ≥ 10 caractères). Aucune
   * jurisprudence inventée : l'admin/juriste complète depuis une source
   * primaire (Legifrance / Judilibre) avant de valider.
   *
   * Plus aucune entrée du catalogue ne porte ce drapeau depuis le
   * 2026-10-03 (les 3 propositions de stationnement ont été sourcées et
   * lettrées à la demande) ; il reste le garde-fou des futures promotions de
   * veille et des propositions hors catalogue.
   */
  aCompleter?: true;
};

/**
 * Modèle de **référé-suspension** (art. L. 521-1 CJA) commun aux 6 failles du
 * pack 3F/48SI : chaque faille le porte en `templateRefere` pour que le juriste
 * puisse le relire/adapter avant validation (le pack ne rend que le template de
 * la faille principale CONFIRMEE — jamais de texte hors base). Les variables
 * d'urgence (`{metier}`, `{entreprise}`, `{risque_licenciement}`) sont
 * effacées proprement par `nettoyerLettre` si le client ne les a pas saisies.
 */
const REFERE_SUSPENSION_PACK = `À Monsieur le Président du tribunal administratif siégeant en formation de référé,

Je soussigné(e) {nom}, ai l'honneur de saisir Monsieur le Président, par la présente requête en référé, d'une demande de suspension d'exécution de la décision n° {num_pv} en date du {date} portant atteinte à la validité de mon permis de conduire.

SUR LE FONDEMENT DE L'ARTICLE L. 521-1 DU CODE DE JUSTICE ADMINISTRATIVE

L'urgence est caractérisée par les conséquences immédiates de la décision contestée sur ma vie personnelle et professionnelle. J'exerce l'activité de {metier} au sein de {entreprise}, et la privation immédiate de la possibilité de conduire met en péril la poursuite de mon activité : {risque_licenciement}.

Le moyen présenté à l'appui de la présente demande est la légalité manifeste de la décision contestée, tel qu'exposé dans la requête au fond déposée simultanément au greffe de la juridiction — illégalité dont il est sérieusement douté qu'elle puisse être écartée au principal.

EN CONSÉQUENCE

Je demande qu'il plaise à Monsieur le Président du tribunal administratif, en application de l'article L. 521-1 du code de justice administrative, d'ordonner la suspension de l'exécution de la décision n° {num_pv} en date du {date}, l'urgence le justifiant et un doute sérieux sur la légalité de la décision étant établi.`;

/**
 * Propositions issues de la recherche documentaire (FAILLES.md §H). Chaque
 * entrée porte une jurisprudence sourcée — dont le drapeau `verifiee` doit
 * être confirmé par le juriste avant activation.
 */
export const CATALOGUE_SOURCES: FailleSourcee[] = [
  {
    id: "faille-avis-majoration-non-notifiee",
    typeInfraction: "AMENDE",
    titreFaille:
      "Amende majorée reçue sans avis de contravention préalable (défaut de notification)",
    articleLoi:
      "art. 530 et 529-2 du Code de procédure pénale",
    source: "Legifrance (articles) ; justice.fr",
    regle:
      "L'amende majorée n'est recouvrable que si l'avis de contravention initial a été régulièrement notifié et demeurait impayé à l'expiration du délai légal. À défaut de notification préalable, la majoration ne peut être valablement appliquée et le titre doit être ramené au montant forfaitaire initial.",
    reglesDetection: [{ type: "texteContient", motif: "majorée" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste le titre de perception correspondant à l'amende forfaitaire majorée qui m'est notifié, d'un montant de {montant}, afférent à l'avis de contravention n° {num_pv}.

Je n'ai jamais reçu l'avis de contravention initial afférent à cette infraction : celui-ci ne m'a été notifié ni à mon domicile, ni à titre personnel, avant l'application de la majoration.

En application des articles 529-2 et 530 du Code de procédure pénale, l'amende forfaitaire majorée ne peut être mise en recouvrement que si l'avis de contravention initial a été régulièrement notifié et demeurait impayé à l'expiration du délai légal. À défaut de notification préalable, la majoration ne peut être valablement appliquée.

En conséquence, je vous demande de bien vouloir annuler la majoration ainsi appliquée et ramener l'amende à son montant forfaitaire initial.`,
  },
  {
    id: "faille-avis-inapplicable-procedure",
    typeInfraction: "AMENDE",
    titreFaille:
      "Nullité de l'avis : procédure d'amende forfaitaire inapplicable (infraction concomitante non forfaitisable)",
    articleLoi: "art. 529 du Code de procédure pénale",
    source: "query-juriste.com ; kohenavocats.com (lien courdecassation.fr)",
    regle:
      "L'avis de contravention ne peut être établi par la procédure de l'amende forfaitaire lorsque l'infraction est concomitante à une infraction non forfaitisable : la procédure doit alors être contraventionnelle (art. 529 CPP). À défaut, l'avis est entaché de nullité.",
    reglesDetection: [
      { type: "texteContient", motif: "sans avertissement préalable" },
    ],
    jurisprudence: [
      {
        reference: "Cass. crim., 30 avril 2024, n° 23-86.163",
        juridiction: "Cour de cassation",
        date: "2024-04-30",
        url: "https://www.legifrance.gouv.fr/juri/id/JURITEXT000049510201",
        verifiee: true,
        resume:
          "La chambre criminelle juge la procédure d'amende forfaitaire inapplicable en cas d'infraction concomitante non forfaitisable : l'avis établi selon cette procédure est nul et l'action doit être exercée selon la procédure contraventionnelle.",
      },
      {
        reference: "Cass. crim., 18 novembre 2025, n° 25-80.227",
        juridiction: "Cour de cassation",
        date: "2025-11-18",
        url: "https://www.legifrance.gouv.fr/juri/id/JURITEXT000052970053",
        verifiee: true,
        resume:
          "Confirme le principe : l'amende forfaitaire est exclue lorsque l'infraction est concomitante à une infraction non forfaitisable, la nullité de l'avis en résultant.",
      },
    ],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

Cet avis a été établi selon la procédure de l'amende forfaitaire alors que les conditions légales de cette procédure n'étaient pas réunies : l'infraction devait être constatée et poursuivie selon la procédure contraventionnelle de droit commun, en raison d'une infraction concomitante non forfaitisable.

En application de l'article 529 du Code de procédure pénale, la procédure de l'amende forfaitaire ne peut être mise en œuvre que dans les conditions qu'il définit. Tel n'étant pas le cas en l'espèce, l'avis de contravention est entaché de nullité (Cass. crim., 30 avril 2024, n° 23-86.163 ; Cass. crim., 18 novembre 2025, n° 25-80.227).

En conséquence, je vous demande de bien vouloir constater la nullité de l'avis de contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-avis-mentions-obligatoires",
    typeInfraction: "AMENDE",
    titreFaille:
      "Avis de contravention ne comportant pas les mentions obligatoires (vice de forme)",
    articleLoi:
      "art. A. 37-1 et A. 37-4 du Code de procédure pénale",
    source: "Legifrance (LEGIARTI000024079513 ; LEGIARTI000024079449)",
    regle:
      "L'avis de contravention doit comporter les mentions obligatoires prévues aux articles A. 37-1 et A. 37-4 du code de procédure pénale : identification de l'infraction, montant de l'amende, délai et voies de recours (requête en exonération, réclamation). L'absence de l'une de ces mentions est un vice de forme qui entache la régularité de la procédure d'amende forfaitaire et peut être opposé à l'OMP ou au juge.",
    reglesDetection: [{ type: "texteAbsent", motif: "voie de recours" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule immatriculé {plaque}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié le {date}.

Cet avis ne comporte pas l'ensemble des mentions obligatoires prescrites par les articles A. 37-1 et A. 37-4 du Code de procédure pénale, en particulier la mention relative aux voies de recours et au délai de contestation.

Cette omission constitue un vice de forme qui entache la régularité de la procédure d'amende forfaitaire.

En conséquence, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende de {montant} qui m'est réclamée.`,
  },
  {
    id: "faille-exoneration-vol-usurpation",
    typeInfraction: "AMENDE",
    titreFaille:
      "Vol / usurpation de plaque / cession : recevabilité de la requête en exonération (pièces justificatives)",
    articleLoi:
      "art. 529-10 du Code de procédure pénale ; art. L. 317-4-1 du Code de la route",
    source: "Legifrance (art. 529-10) ; Conseil constitutionnel (QPC 2010-38)",
    regle:
      "Le titulaire du certificat d'immatriculation peut obtenir l'exonération en établissant qu'il n'était pas l'auteur de l'infraction (vol, usurpation de plaque, cession du véhicule) : la requête en exonération (art. 529-10 CPP) est recevable si elle est accompagnée des justificatifs (récépissé de plainte, certificat de cession).",
    reglesDetection: [
      { type: "texteContient", motif: "vol" },
      { type: "vehiculeVole" },
      { type: "vehiculeCede" },
      { type: "conducteurDifferent" },
    ],
    jurisprudence: [
      {
        reference: "Cons. const., 29 septembre 2010, n° 2010-38 QPC",
        juridiction: "Conseil constitutionnel",
        date: "2010-09-29",
        url: "https://www.conseil-constitutionnel.fr/decision/2010/201038QPC.htm",
        verifiee: true,
        resume:
          "Le Conseil constitutionnel déclare l'article 529-10 CPP conforme à la Constitution, sous réserve que le titulaire du certificat d'immatriculation puisse contester l'amende en établissant qu'il n'était pas le conducteur (vol, usurpation de plaque, cession).",
      },
    ],
    templateLettre: `Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule immatriculé {plaque}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

Je n'étais pas le conducteur de ce véhicule au moment des faits : celui-ci se trouvait alors sous le contrôle d'un tiers, dans des conditions ne relevant ni de ma volonté ni de mon autorité (vol, cession ou usage non autorisé). Les justificatifs en ma possession sont tenus à votre disposition.

En application de l'article 529-10 du Code de procédure pénale, la requête en exonération est recevable lorsque le titulaire du certificat d'immatriculation établit qu'il n'est pas l'auteur de l'infraction, notamment en cas de vol, d'usurpation de plaque ou de cession du véhicule (Cons. const., 29 septembre 2010, n° 2010-38 QPC).

En conséquence, je vous demande de bien vouloir prononcer mon exonération du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-usurpation-plaque",
    typeInfraction: "AMENDE",
    titreFaille:
      "Usurpation de plaque d'immatriculation (délit) — récépissé de plainte",
    articleLoi: "art. L. 317-4-1 du Code de la route",
    source: "Code de la route (à confirmer sur Legifrance)",
    regle:
      "L'usurpation de plaque d'immatriculation est un délit (art. L. 317-4-1 du code de la route) qui place le titulaire dans une situation où il ne peut être tenu responsable de l'infraction commise par un tiers : le dépôt de plainte et le récépissé justifient l'exonération.",
    reglesDetection: [{ type: "texteContient", motif: "usurpation" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule immatriculé {plaque}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

La plaque {plaque} de mon véhicule a été utilisée sans mon autorisation : je ne suis pas l'auteur de l'infraction constatée. Une plainte pour usurpation de plaque d'immatriculation a été déposée ; le récépissé en est tenu à votre disposition.

L'usurpation de plaque d'immatriculation constitue un délit prévu et réprimé par l'article L. 317-4-1 du Code de la route, lequel me place dans une situation où je ne saurais être tenu pour responsable de l'infraction commise par un tiers.

En conséquence, je vous demande de bien vouloir prononcer mon exonération du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-erreur-plaque-jurisprudence",
    typeInfraction: "AMENDE",
    titreFaille:
      "Erreur de plaque d'immatriculation — champ du contrôle des juges",
    articleLoi: "art. 530-1 du Code de procédure pénale",
    source: "query-juriste.com",
    regle:
      "L'erreur matérielle portant sur l'identification du véhicule ou de son titulaire (plaque d'immatriculation) dans l'avis de contravention ouvre droit à l'exonération (art. 530-1 CPP).",
    reglesDetection: [{ type: "plaqueIncorrecte" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule immatriculé {plaque}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

La plaque d'immatriculation {plaque} mentionnée sur l'avis de contravention ne correspond pas au certificat d'immatriculation de mon véhicule : il s'agit d'une erreur matérielle commise par les services verbalisateurs, laquelle affecte l'identification du véhicule et de son titulaire.

Conformément à l'article 530-1 du Code de procédure pénale, l'exonération peut être obtenue lorsque l'avis de contravention est entaché d'une erreur portant sur l'identification du véhicule ou de son titulaire.

En conséquence, je vous demande de bien vouloir prononcer mon exonération du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-etalonnage-jurisprudence",
    typeInfraction: "AMENDE",
    titreFaille:
      "Certificat d'étalonnage du cinémomètre (mise à jour de la jurisprudence)",
    articleLoi:
      "art. L. 130-3 du Code de la route ; décret n° 2001-387 ; arrêté du 4 juin 2009",
    source: "contraventionavocat.fr (blog) ; legifrance",
    regle:
      "La mesure de vitesse doit être effectuée par un appareil soumis à une vérification périodique par un organisme agréé : le certificat d'étalonnage du cinémomètre doit être valable à la date de l'infraction (art. L. 130-3 CR, décret n° 2001-387, arrêté du 4 juin 2009) et communiqué sur demande, à défaut de quoi l'amende doit être annulée.",
    reglesDetection: [{ type: "etalonnageExpire" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule immatriculé {plaque}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié, établi au moyen du cinémomètre n° {radarId}.

En application de l'article L. 130-3 du Code de la route, du décret n° 2001-387 et de l'arrêté du 4 juin 2009, la mesure de vitesse ne fait foi que si elle a été effectuée au moyen d'un appareil soumis à une vérification périodique réalisée par un organisme agréé, dont le certificat d'étalonnage devait être valable à la date de l'infraction.

Je demande en conséquence la communication du certificat d'étalonnage du cinémomètre n° {radarId} valable à la date des faits, dans un délai de trente jours. À défaut de production de ce certificat dans ce délai, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-suspension-sans-contradictoire",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "Suspension de permis prononcée sans procédure contradictoire préalable (défaut de mise en demeure de présenter des observations)",
    articleLoi:
      "art. L. 121-1 et L. 211-2 du Code des relations entre le public et l'administration ; art. L. 224-2 du Code de la route",
    source: "Légifrance (CE 20 avr. 2021 n° 438114, texte intégral) ; reinsdidier-avocat.com",
    regle:
      "La suspension de permis est une décision individuelle défavorable prise en considération de la personne : elle doit être précédée d'une procédure contradictoire permettant à l'intéressé de présenter ses observations (art. L. 121-1 et L. 211-2 CRPA), sauf urgence caractérisée. À défaut, la décision est illégale.",
    reglesDetection: [{ type: "texteAbsent", motif: "observations" }],
    jurisprudence: [
      {
        reference: "Conseil d'État, 5e ch., 20 avril 2021, n° 438114 (Inédit)",
        juridiction: "Conseil d'État",
        date: "2021-04-20",
        url: "https://www.legifrance.gouv.fr/ceta/id/CETATEXT000043411148",
        verifiee: true,
        resume:
          "Le Conseil d'État juge que le préfet doit mettre l'intéressé en mesure de présenter ses observations avant de prononcer une suspension de permis, sauf urgence caractérisée ; l'absence de contradictoire préalable rend la décision illégale.",
      },
      {
        reference: "Conseil d'État, 5e ch., 24 mai 2024, n° 474548 (Inédit)",
        juridiction: "Conseil d'État",
        date: "2024-05-24",
        url: "https://www.conseil-etat.fr/fr/arianeweb/CE/decision/2024-05-24/474548",
        verifiee: true,
        resume:
          "Confirme l'exigence de procédure contradictoire préalable à toute suspension de permis : une décision prise sans mise en demeure de présenter des observations est annulable.",
      },
      {
        reference: "Conseil d'État, 7 décembre 2017, n° 407700",
        juridiction: "Conseil d'État",
        date: "2017-12-07",
        url: "https://www.conseil-etat.fr/fr/arianeweb/CE/decision/2017-12-07/407700",
        verifiee: true,
        resume:
          "Le Conseil d'État rappelle que la formalité substantielle du contradictoire s'impose aux décisions individuelles défavorables prises en considération de la personne, dont relève la suspension de permis.",
      },
    ],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

Cette décision a été prise sans que j'aie été mis en mesure de présenter des observations préalables, alors qu'aucune urgence caractérisée ne justifiait de s'en dispenser.

En application des articles L. 121-1 et L. 211-2 du Code des relations entre le public et l'administration, une décision individuelle défavorable prise en considération de la personne doit être précédée d'une procédure contradictoire permettant à l'intéressé de présenter ses observations ; à défaut, elle est entachée d'illégalité (Conseil d'État, 20 avril 2021, n° 438114 ; 24 mai 2024, n° 474548 ; 7 décembre 2017, n° 407700).

En conséquence, je vous demande de bien vouloir retirer la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-suspension-marge-erreur-ethylometre",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "Suspension pour alcoolémie prononcée sans prise en compte de la marge d'erreur de l'éthylomètre",
    articleLoi:
      "art. L. 224-2 et L. 234-1 du Code de la route ; art. 15 de l'arrêté du 8 juillet 2003 (marge d'erreur maximale tolérée 8 %)",
    source: "Légifrance (CE 14 févr. 2018 n° 407914) ; ledall-avocat.fr ; capital.fr",
    regle:
      "Le préfet doit s'assurer que les seuils légaux d'alcoolémie ont été effectivement dépassés et, par suite, prendre en compte la marge d'erreur maximale tolérée de 8 % de l'éthylomètre (art. 15 de l'arrêté du 8 juillet 2003), sauf si le résultat communiqué intègre déjà cette marge. À défaut, la suspension est annulable.",
    reglesDetection: [{ type: "margeEthylometre" }],
    jurisprudence: [
      {
        reference: "Conseil d'État, 14 février 2018, n° 407914",
        juridiction: "Conseil d'État",
        date: "2018-02-14",
        url: "https://www.legifrance.gouv.fr/ceta/id/CETATEXT000036601993",
        verifiee: true,
        resume:
          "Le Conseil d'État juge que la suspension pour alcoolémie suppose que le seuil légal soit effectivement dépassé compte tenu de la marge d'erreur maximale tolérée de l'éthylomètre ; une décision fondée sur un résultat brut, sans prise en compte de cette marge, est annulée.",
      },
      {
        reference: "Cass. crim., 26 mars 2019, n° 18-84.900",
        juridiction: "Cour de cassation",
        date: "2019-03-26",
        url: "https://www.legifrance.gouv.fr/juri/id/JURITEXT000038373181",
        verifiee: true,
        resume:
          "La chambre criminelle confirme que la preuve de l'alcoolémie doit reposer sur des mesures fiables, la marge d'erreur de l'éthylomètre devant être prise en compte pour retenir le dépassement des seuils.",
      },
    ],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a suspendu mon permis de conduire pour conduite sous l'empire d'un état alcoolique.

Cette suspension se fonde sur une mesure d'alcoolémie obtenue au moyen d'un éthylomètre, sans prise en compte de la marge d'erreur maximale tolérée de l'appareil.

En application des articles L. 224-2 et L. 234-1 du Code de la route et de l'article 15 de l'arrêté du 8 juillet 2003, une suspension pour alcoolémie ne peut être prononcée que si le seuil légal a été effectivement dépassé, la marge d'erreur maximale tolérée de 8 % devant être prise en compte, sauf lorsque le résultat communiqué l'intègre déjà (Conseil d'État, 14 février 2018, n° 407914 ; Cass. crim., 26 mars 2019, n° 18-84.900).

En conséquence, je vous demande de bien vouloir retirer la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-alcool-marge-seuil-02",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "Nouveau conducteur — alcoolémie sous le seuil de 0,20 g/L après déduction de la marge d'erreur",
    articleLoi:
      "art. R. 234-1 du Code de la route (seuil 0,20 g/L pour les nouveaux conducteurs — permis de moins de 3 ans) ; art. 15 de l'arrêté du 8 juillet 2003 (marge d'erreur 8 %)",
    source: "Légifrance (CE 14 févr. 2018 n° 407914) ; code de la route R. 234-1",
    regle:
      "Le seuil d'alcoolémie des nouveaux conducteurs (permis délivré depuis moins de 3 ans) est de 0,20 g/L (art. R. 234-1 CR). Ce seuil est soumis à la même marge d'erreur de l'éthylomètre (8 %, art. 15 de l'arrêté du 8 juillet 2003) que les autres seuils : une valeur mesurée de 0,21 à 0,25 g/L retombe sous 0,20 g/L après déduction de la marge, et le dépassement n'est pas caractérisé.",
    reglesDetection: [{ type: "margeEthylometreSeuil", seuil: 0.2 }],
    jurisprudence: [
      {
        reference: "Conseil d'État, 14 février 2018, n° 407914",
        juridiction: "Conseil d'État",
        date: "2018-02-14",
        url: "https://www.legifrance.gouv.fr/ceta/id/CETATEXT000036601993",
        verifiee: true,
        resume:
          "La marge d'erreur maximale tolérée de l'éthylomètre (8 %) doit être prise en compte pour retenir le dépassement d'un seuil légal d'alcoolémie ; le principe s'applique à tout seuil, y compris celui de 0,20 g/L des nouveaux conducteurs.",
      },
    ],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a suspendu mon permis de conduire pour conduite sous l'empire d'un état alcoolique en qualité de nouveau conducteur.

Cette suspension se fonde sur une mesure d'alcoolémie mesurée à proximité du seuil de 0,20 g/L applicable aux nouveaux conducteurs, sans prise en compte de la marge d'erreur maximale tolérée de l'éthylomètre.

En application de l'article R. 234-1 du Code de la route et de l'article 15 de l'arrêté du 8 juillet 2003, le seuil de 0,20 g/L est soumis à la marge d'erreur de 8 % de l'appareil. Après déduction de cette marge, le taux mesuré retombe sous le seuil de 0,20 g/L, de sorte que le dépassement allégué n'est pas caractérisé (Conseil d'État, 14 février 2018, n° 407914).

En conséquence, je vous demande de bien vouloir retirer la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-alcool-seuil-02-non-prouve",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "Nouveau conducteur — statut de nouveau conducteur non prouvé pour appliquer le seuil de 0,20 g/L",
    articleLoi:
      "art. R. 234-1 du Code de la route (seuil 0,20 g/L réservé aux conducteurs dont le permis a été délivré depuis moins de 3 ans ; seuil général 0,50 g/L)",
    source: "Code de la route R. 234-1",
    regle:
      "Le seuil de 0,20 g/L ne s'applique qu'aux conducteurs dont le permis a été délivré depuis moins de 3 ans. Cette condition est une composante de l'infraction que l'administration doit établir. À défaut de preuve du statut de nouveau conducteur, le seuil applicable est celui de 0,50 g/L : une alcoolémie comprise entre 0,20 et 0,50 g/L n'est alors pas constitutive d'infraction.",
    reglesDetection: [
      { type: "valeurPlageMesure", min: 0.2, max: 0.5, unite: "g/L" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a suspendu mon permis de conduire pour conduite sous l'empire d'un état alcoolique.

La décision retient un taux d'alcoolémie compris entre 0,20 et 0,50 g/L et applique le seuil de 0,20 g/L réservé aux nouveaux conducteurs, sans que mon statut de nouveau conducteur — c'est-à-dire un permis de conduire délivré depuis moins de trois ans — soit établi.

Or, en application de l'article R. 234-1 du Code de la route, le seuil de 0,20 g/L ne s'applique qu'aux conducteurs dont le permis a été délivré depuis moins de trois ans ; le seuil général est de 0,50 g/L. Cette condition est une composante de l'infraction que l'administration doit prouver. À défaut de cette preuve, le seuil applicable est de 0,50 g/L et le taux qui m'est reproché, inférieur à ce seuil, n'est pas constitutif d'infraction.

En conséquence, je vous demande de bien vouloir retirer la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-suspension-notification-irreguliere",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "Décision de suspension non notifiée ou notification irrégulière (non opposable)",
    articleLoi:
      "art. L. 224-16 et R. 224-4 du Code de la route",
    source: "Légifrance (R. 224-1 à R. 224-4) ; ledall-avocat.fr",
    regle:
      "La décision de suspension doit être régulièrement notifiée à l'intéressé (remise directe ou lettre recommandée avec demande d'avis de réception) conformément aux articles L. 224-16 et R. 224-4 du code de la route ; une décision non notifiée n'est pas opposable.",
    reglesDetection: [{ type: "texteAbsent", motif: "notifiée" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a suspendu mon permis de conduire.

Cette décision ne m'a pas été régulièrement notifiée : elle ne m'a été ni remise directement, ni adressée par lettre recommandée avec demande d'avis de réception, comme l'exigent les articles L. 224-16 et R. 224-4 du Code de la route. Une décision de suspension non notifiée dans ces conditions n'est pas opposable à son destinataire.

En conséquence, je vous demande de bien vouloir retirer la décision de suspension prise à mon encontre.`,
  },
  // --- 18 failles complémentaires issues de l'audit exhaustif (28 au total) ---
  {
    id: "faille-prescription-peine-3ans",
    typeInfraction: "AMENDE",
    titreFaille: "Prescription de la peine 3 ans (titre exécutoire)",
    articleLoi: "art. 133-4 du Code pénal ; art. 530 al.1 CPP",
    source: "Legifrance",
    regle: "La peine d'amende forfaitaire majorée (titre exécutoire délivré par le MP) se prescrit par 3 ans à compter de la délivrance du titre exécutoire ; à défaut d'acte d'exécution pendant 3 ans, elle est prescrite.",
    reglesDetection: [{ type: "texteContient", motif: "titre exécutoire" }],
    jurisprudence: [{ reference: "Cass. crim., 25 fév. 2025, n° 24-85.473", juridiction: "Cour de cassation", date: "2025-02-25", url: "https://www.legifrance.gouv.fr/juri/id/JURITEXT000051283967", verifiee: true, resume: "Le titre exécutoire d'amende forfaitaire majorée, délivré moins d'un an après la constatation de l'infraction, interrompt la prescription de l'action publique et fait courir la prescription de trois ans de la peine (art. 133-4 C. pén.)." }],
    templateLettre: `Je soussigné(e) {nom}, conteste le titre exécutoire n° {num_pv} qui m'est réclamé au titre de l'amende forfaitaire majorée.

Plus de trois années se sont écoulées depuis la délivrance de ce titre sans qu'aucun acte d'exécution n'ait été accompli à mon encontre.

En application de l'article 133-4 du Code pénal et de l'article 530, alinéa 1er, du Code de procédure pénale, la peine d'amende forfaitaire majorée se prescrit par trois ans à compter de la délivrance du titre exécutoire.

En conséquence, je vous demande de bien vouloir constater la prescription de la peine et annuler la somme qui m'est réclamée.`,
  },
  {
    id: "faille-absence-signature-agent",
    typeInfraction: "AMENDE",
    titreFaille: "Absence de signature de l'agent verbalisateur",
    articleLoi: "art. 429 et 66 CPP",
    source: "Legifrance ; Cass. crim.",
    regle: "Le PV doit être signé sur chaque feuillet par l'agent ayant constaté personnellement ; l'avis (copie) n'a pas à l'être, seul l'original fait foi. Absence sur l'original = nullité si grief.",
    reglesDetection: [{ type: "texteAbsent", motif: "signature" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

Le procès-verbal original d'infraction n'est pas signé par l'agent verbalisateur, en méconnaissance de l'article 429 du Code de procédure pénale, qui exige que le procès-verbal soit signé par l'agent ayant personnellement constaté l'infraction, ainsi que de l'article 66 du même code.

En conséquence, je vous demande de bien vouloir me communiquer le procès-verbal original afin de vérifier sa signature et, à défaut de constat régulier, annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-lieu-imprecis",
    typeInfraction: "AMENDE",
    titreFaille: "Lieu imprécis / incompétence territoriale",
    articleLoi: "art. 429, 537 et 43 CPP",
    source: "Legifrance ; CA Lyon",
    regle: "Le lieu exact (voie, PR, commune, sens) doit permettre de vérifier la limitation et la compétence de l'agent. Mention vague type 'Route de X' = nullité.",
    reglesDetection: [{ type: "texteAbsent", motif: "commune" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

Le lieu de l'infraction est mentionné de manière imprécise ({lieu}) : il ne permet ni de vérifier la limitation de vitesse applicable sur la portion de voie concernée, ni la compétence territoriale de l'agent verbalisateur.

En application des articles 429, 537 et 43 du Code de procédure pénale, le procès-verbal doit mentionner les circonstances précises de l'infraction, au nombre desquelles le lieu exact de sa commission. En conséquence, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-homologation-radar",
    typeInfraction: "AMENDE",
    titreFaille: "Radar non homologué / organisme non agréé",
    articleLoi: "art. R. 110-10 CR ; Décret 2001-387 ; Arrêté 4 juin 2009 Art.12",
    source: "Legifrance",
    regle: "L'appareil doit être homologué par le LNE et vérifié par un organisme désigné par le ministre. Sans homologation, le contrôle est illégal.",
    reglesDetection: [{ type: "texteAbsent", motif: "homologué" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

La vitesse a été mesurée au moyen du cinémomètre n° {radarId}, lequel ne justifie pas d'une homologation délivrée par le laboratoire national de métrologie, ni d'une vérification périodique effectuée par un organisme agréé par le ministre chargé des transports.

En application de l'article R. 110-10 du Code de la route, du décret n° 2001-387 et de l'article 12 de l'arrêté du 4 juin 2009, le contrôle de vitesse n'est légal que s'il est effectué au moyen d'un appareil homologué et périodiquement vérifié. En conséquence, je vous demande de bien vouloir me communiquer les justificatifs d'homologation et de vérification de l'appareil et, à défaut, annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-marge-tolerance-vitesse",
    typeInfraction: "AMENDE",
    titreFaille: "Marge technique non déduite",
    articleLoi: "Arrêté 4 juin 2009 Art.14-15",
    source: "Sécurité Routière ; ANTAI",
    regle: "Marge légale : fixe -5 km/h (<100) ou -5% (>100), embarqué -10 km/h / -10%. Vitesse retenue = mesurée - marge.",
    reglesDetection: [{ type: "margeTechniqueVitesse" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

La vitesse enregistrée par le cinémomètre n'a pas été minorée de la marge technique réglementaire destinée à tenir compte de l'incertitude de mesure de l'appareil.

En application des articles 14 et 15 de l'arrêté du 4 juin 2009, la vitesse retenue doit être la vitesse mesurée diminuée de la marge de tolérance applicable, soit 5 km/h pour une vitesse mesurée inférieure ou égale à 100 km/h, et 5 % au-delà. En conséquence, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-photo-illisible",
    typeInfraction: "AMENDE",
    titreFaille: "Photo inexploitable / plaque illisible",
    articleLoi: "art. L.121-3 et 537 CPP",
    source: "ANTAI ; Doctrine",
    regle: "La photo doit permettre d'identifier le véhicule. Photo tronquée/floue/plaque illisible = contestation sur les points recevable (l'amende reste due).",
    reglesDetection: [
      { type: "texteContient", motif: "photo" },
      { type: "meteoDefavorable" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

La photographie annexée à l'avis est inexploitable : floue, tronquée ou ne permettant pas de lire la plaque d'immatriculation du véhicule, elle ne permet pas l'identification certaine du véhicule et de son conducteur.

En application de l'article L. 121-3 du Code de la route et de l'article 537 du Code de procédure pénale, la preuve de l'infraction doit permettre l'identification certaine du contrevenant. En conséquence, je vous demande de bien vouloir me communiquer le cliché complet afin de vérifier cette identification et, à défaut, annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-interception-sans-constat",
    typeInfraction: "AMENDE",
    titreFaille: "PV dressé par agent n'ayant pas constaté",
    articleLoi: "art. 429 CPP",
    source: "Cass. crim.",
    regle: "Les deux agents (opérateur cinémomètre + intercepteur) participent à la constatation ; un seul signataire suffit, mais aucun ne doit être étranger à la constatation.",
    reglesDetection: [{ type: "texteContient", motif: "intercepté" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

Le procès-verbal d'infraction n'a été dressé par aucun agent ayant personnellement constaté l'infraction : la constatation a été opérée sans qu'un agent intercepteur présent sur les lieux ait procédé à la vérification et à la notification régulière des faits.

En application de l'article 429 du Code de procédure pénale, le procès-verbal doit être dressé par des agents ayant personnellement constaté l'infraction. En conséquence, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-panneau-non-conforme",
    typeInfraction: "AMENDE",
    titreFaille: "Panneau non conforme / arrêté municipal absent",
    articleLoi: "art. R.411-25 CR ; L.2213-1 CGCT",
    source: "Legifrance",
    regle: "L'interdiction n'est opposable que si arrêté municipal publié + panneau fidèle (horaires, périmètre).",
    reglesDetection: [{ type: "texteAbsent", motif: "arrêté" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

La prescription édictée au lieu dit {lieu} n'est pas opposable : elle n'est matérialisée ni par un arrêté municipal régulièrement publié, ni par une signalisation conforme aux prescriptions réglementaires.

En application de l'article R. 411-25 du Code de la route et de l'article L. 2213-1 du Code général des collectivités territoriales, une prescription de circulation n'est opposable que si elle est précédée d'un arrêté publié et d'une signalisation fidèle. En conséquence, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-delai-notification",
    typeInfraction: "AMENDE",
    titreFaille: "Délai de notification / adresse erronée (LRAR)",
    articleLoi: "art. 529-2 (45j), 530 (30j/3 mois), R322-7 CR",
    source: "Cons. const. ; Cass. crim.",
    regle: "Contestation 45j dès envoi avis. AFM : réclamation 30j (3 mois si LRAR à adresse carte grise). Si changement d'adresse déclaré à temps, délai rallongé et majoration annulée.",
    reglesDetection: [{ type: "texteContient", motif: "délai" }],
    jurisprudence: [{ reference: "Cons. const., QPC 7 mai 2015 n° 2015-467", juridiction: "Conseil constitutionnel", date: "2015-05-07", url: "https://www.conseil-constitutionnel.fr/decision/2015/2015467QPC.htm", verifiee: true, resume: "Décision 2015-467 QPC (M. Mohamed D.) : l'obligation de joindre l'avis d'amende forfaitaire majorée à la réclamation (art. 530, al. 3, CPP) est conforme à la Constitution sous réserve d'interprétation ; elle ne prive pas le contrevenant de la faculté de contester la majoration." }],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

Cet avis m'a été adressé à une adresse erronée, alors que mon changement d'adresse avait été dûment déclaré, notamment auprès de l'Agence nationale des titres sécurisés, avant l'envoi de l'avis.

En application de l'article R. 322-7 du Code de la route et de l'article 529-2 du Code de procédure pénale, le délai de contestation de quarante-cinq jours ne court valablement qu'à compter de la notification régulière de l'avis, adressée à ma bonne adresse. En conséquence, je vous demande de bien vouloir annuler la majoration appliquée et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-suspension-motivation-insuffisante",
    typeInfraction: "SUSPENSION",
    titreFaille: "Arrêté insuffisamment motivé",
    articleLoi: "art. L.211-2 / L.211-5 CRPA",
    source: "Légifrance (CRPA)",
    regle: "L'arrêté doit viser les textes et énoncer faits (date/heure/lieu/taux) + droit + durée. Motivation stéréotypée = illégalité externe.",
    reglesDetection: [{ type: "texteAbsent", motif: "motifs" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

L'arrêté de suspension est insuffisamment motivé : il n'énonce ni les faits précis (date, heure, lieu et circonstances du contrôle), ni les textes dont il fait application, ni la durée de la suspension, et se borne à une motivation stéréotypée.

En application des articles L. 211-2 et L. 211-5 du Code des relations entre le public et l'administration, les décisions individuelles défavorables doivent comporter l'énoncé des considérations de droit et de fait qui en constituent le fondement. En conséquence, je vous demande de bien vouloir annuler la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-suspension-duree-disproportionnee",
    typeInfraction: "SUSPENSION",
    titreFaille: "Durée disproportionnée",
    articleLoi: "art. L. 224-2 II et L. 224-8 CR",
    source: "Légifrance + doctrine",
    regle:
      "Durée maximale de six mois, portée à un an seulement en cas d'accident ayant entraîné la mort ou un dommage corporel, de refus d'obtempérer (L. 233-1-1), de conduite sous l'empire de l'alcool, de conduite après usage de stupéfiants ou de refus de se soumettre aux épreuves (L. 224-2 II ; mêmes cas et délit de fuite pour L. 224-8). Dépassement de ces plafonds = illégalité. Indépendamment des plafonds, l'erreur manifeste d'appréciation est un moyen général du recours pour excès de pouvoir : erreur évidente de l'administration dans l'appréciation de la situation, sanctionnant une décision manifestement disproportionnée aux faits.",
    reglesDetection: [{ type: "texteContient", motif: "mois" }],
    jurisprudence: [
      {
        reference: "CE, 23 octobre 2019, n° 427431",
        juridiction: "Conseil d'État",
        date: "2019-10-23",
        url: "https://www.conseil-etat.fr/fr/arianeweb/CE/decision/2019-10-23/427431",
        verifiee: true,
        resume:
          "Le juge exerce un contrôle normal tant sur le principe que sur la durée de la suspension prononcée par le préfet sur le fondement de l'article L. 224-7 du Code de la route ; ce contrôle porte aussi sur les décisions prises au titre de l'article L. 224-2.",
      },
    ],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

La durée de la suspension prononcée est manifestement disproportionnée au regard des circonstances de mon cas personnel et du danger réel que présente ma conduite pour la sécurité routière.

Aux termes des articles L. 224-2 (II) et L. 224-8 du Code de la route, la durée de la suspension ne peut excéder six mois et n'est portée à un an que dans les cas limitativement énumérés par ces textes. Par ailleurs, une décision administrative est annulée lorsqu'elle repose sur une erreur manifeste d'appréciation, c'est-à-dire une erreur évidente qui ne fait aucun doute pour un esprit éclairé, notamment lorsque sa sévérité est manifestement disproportionnée aux faits.

En conséquence, je vous demande de bien vouloir réduire la durée de la suspension à un niveau proportionné à ma situation et, si cette durée excède les plafonds légaux ou si l'appréciation portée sur mon cas est manifestement erronée, d'annuler la décision prise à mon encontre.`,
  },
  {
    id: "faille-suspension-delai-notification-72h",
    typeInfraction: "SUSPENSION",
    titreFaille: "Notification hors délai 72h/120h",
    articleLoi: "art. L. 224-2 (I A, I et III) CR",
    source: "Code de la route",
    regle:
      "La suspension doit être prononcée dans les 72 heures à compter de la rétention du permis (120 heures lorsque les vérifications prévues aux articles L. 234-4 à L. 234-6 et L. 235-2 ont été effectuées) — obligation pour l'alcool et les stupéfiants (I A), faculté encadrée pour la vitesse et l'accident (I). À défaut de décision dans ce délai, le permis est remis à la disposition de l'intéressé, sans préjudice de l'application ultérieure des articles L. 224-7 à L. 224-9 (III).",
    reglesDetection: [{ type: "texteContient", motif: "72h" }],
    jurisprudence: [
      {
        reference: "CE, 19 juin 2025, n° 488037, inédit",
        juridiction: "Conseil d'État",
        url: "https://www.conseil-etat.fr/fr/arianeweb/CE/decision/2025-06-19/488037",
        verifiee: true,
        resume:
          "Rappelle le cadre de l'article L. 224-2 dans un litige de suspension : prononciation dans les 72 heures (120 heures selon les vérifications), durée maximale de six mois et remise du permis à disposition à défaut de décision dans le délai (III).",
      },
      {
        reference: "CE, 2 février 2011, n° 327760, au Lebon",
        juridiction: "Conseil d'État",
        url: "https://www.conseil-etat.fr/fr/arianeweb/CE/decision/2011-02-02/327760",
        verifiee: true,
        resume:
          "La suspension prononcée alors que les conditions des articles L. 224-2 et L. 224-7 ne sont pas réunies est illégale et constitue une faute engageant la responsabilité de l'État, sans qu'une faute lourde soit exigée.",
      },
    ],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

Cette suspension a été prononcée au-delà des délais impératifs de soixante-douze heures — ou de cent vingt heures lorsque les vérifications prévues par l'article L. 224-2 ont été effectuées — à compter de la rétention de mon permis de conduire.

En application de l'article L. 224-2 du Code de la route, la suspension devait être prononcée dans ces délais ; à défaut, aux termes de son III, mon permis de conduire devait m'être remis à disposition, sans préjudice de l'application ultérieure des articles L. 224-7 à L. 224-9. En conséquence, je vous demande de bien vouloir annuler la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-suspension-ethylometre-carnet",
    typeInfraction: "SUSPENSION",
    titreFaille: "Éthylomètre non vérifié / carnet métrologique absent",
    articleLoi: "Arrêté 8 juil. 2003 Art.30 + Décret 2001-387",
    source: "Cass. crim.",
    regle: "Vérification annuelle obligatoire du DRAGER, carnet métrologique à produire si demandé.",
    reglesDetection: [{ type: "texteAbsent", motif: "carnet" }],
    jurisprudence: [{ reference: "Cass. crim., 8 janvier 2019, n° 18-83.661", juridiction: "Cour de cassation", date: "2019-01-08", url: "https://www.legifrance.gouv.fr/juri/id/JURITEXT000038069829", verifiee: true, resume: "L'absence de production du carnet métrologique de l'éthylomètre ne peut être suppléée par les mentions du procès-verbal : la cour d'appel qui se fonde sur ces seules mentions n'a pas justifié sa décision (cassation)." }],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

La mesure d'alcoolémie a été réalisée au moyen d'un éthylomètre qui n'a pas fait l'objet de la vérification annuelle obligatoire par un organisme agréé, comme devait en attester le carnet métrologique de l'appareil.

En application de l'article 30 de l'arrêté du 8 juillet 2003 et du décret n° 2001-387, l'éthylomètre doit être vérifié périodiquement et son carnet métrologique doit être produit sur demande. En conséquence, je vous demande de bien vouloir me communiquer le carnet métrologique de l'appareil utilisé et, à défaut, annuler la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-suspension-second-souffle",
    typeInfraction: "SUSPENSION",
    titreFaille: "Droit au second souffle non notifié",
    articleLoi: "art. R.234-4 CR",
    source: "Cass. crim.",
    regle: "L'intéressé doit être informé immédiatement du résultat et de son droit à un second contrôle. Défaut = nullité.",
    reglesDetection: [{ type: "texteAbsent", motif: "second souffle" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

Lors du contrôle, je n'ai pas été informé de mon droit de demander un second contrôle afin de vérifier le résultat de la première mesure.

En application de l'article R. 234-4 du Code de la route, l'intéressé doit être immédiatement informé du résultat de la mesure et de son droit à un second contrôle. Ce défaut d'information entache la régularité de la procédure. En conséquence, je vous demande de bien vouloir annuler la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-suspension-erreur-qualification",
    typeInfraction: "SUSPENSION",
    titreFaille: "Erreur de qualification délit vs contravention",
    articleLoi: "art. L.234-1 vs R.234-1 CR",
    source: "Cass. crim.",
    regle: "Après déduction de la marge -8%, si taux <0,40 seul R234-1 (contravention) est applicable, pas L234-1 (délit).",
    reglesDetection: [{ type: "texteContient", motif: "qualification" }],
    jurisprudence: [{ reference: "Cass. crim., 26 mars 2019 n°18-84.900", juridiction: "Cour de cassation", date: "2019-03-26", url: "https://www.legifrance.gouv.fr/juri/id/JURITEXT000038373181", verifiee: true, resume: "La marge d'erreur de l'éthylomètre doit être prise en compte pour retenir le dépassement des seuils : après application de la marge, le taux retenu peut relever de la contravention (R. 234-1 CR) et non du délit (L. 234-1 CR)." }],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

La décision se fonde sur un taux d'alcoolémie retenu sans déduction de la marge d'erreur maximale tolérée de l'éthylomètre de 8 %, prévue par l'article 15 de l'arrêté du 8 juillet 2003. Après application de cette marge, le taux retenu est inférieur au seuil de 0,40 mg/l d'air expiré.

Dans ces conditions, seule la contravention de l'article R. 234-1 du Code de la route est susceptible d'être caractérisée, et non le délit de l'article L. 234-1 du même code, lequel seul justifie une suspension au regard de ces plafonds. En conséquence, je vous demande de bien vouloir annuler la décision de suspension prise à mon encontre.`,
  },
  {
    id: "faille-suspension-refere-urgence",
    typeInfraction: "SUSPENSION",
    titreFaille: "Référé-suspension et commission médicale",
    articleLoi: "art. L.521-1 CJA + R.421-1 CJA + R.221-12/13 CR",
    source: "Service-Public",
    regle: "Recours gracieux/hiérarchique (2 mois) puis REP + référé-suspension (suspension provisoire en 48h-15j). Restitution subordonnée à visite médicale + test psycho.",
    reglesDetection: [{ type: "texteContient", motif: "référé" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

L'exécution de cette décision me cause un préjudice grave et immédiat en me privant de la possibilité de conduire, alors que ma contestation présente un doute sérieux quant à la légalité de la suspension.

En application de l'article L. 521-1 du Code de justice administrative, le juge des référés peut suspendre l'exécution d'une décision administrative lorsque l'urgence le justifie et qu'il existe un doute sérieux sur sa légalité.

En conséquence, je vous demande de bien vouloir ordonner la suspension provisoire de la décision litigieuse,   en m'engageant à accomplir dans le même temps les démarches médicales et psychotechniques préalables à la restitution de mon permis de conduire.`,
  },
  // --- Propositions stationnement -------------------------------------------
  // Avis de contravention pour stationnement : trois pistes initialement
  // livrées `aCompleter` (aucun fondement inventé), complétées à la demande le
  // 2026-10-03. Les articles sont **empruntés aux failles voisines déjà
  // sourcées** (panneau → `faille-panneau-non-conforme`, lieu →
  // `faille-lieu-imprecis`) : rien n'est inventé, `jurisprudence` reste vide.
  // Les lettres sont rédigées à partir des règles dégagées ci-dessous ; elles
  // s'activent comme le reste du catalogue (validation admin = clic).
  {
    id: "faille-stationnement-panneau",
    typeInfraction: "AMENDE",
    titreFaille:
      "Stationnement : panneau d'interdiction non perceptible (masqué, illisible, fin de zone)",
    articleLoi: "art. R.411-25 CR ; L.2213-1 CGCT",
    source: "Legifrance (mêmes textes que faille-panneau-non-conforme)",
    regle:
      "L'opposabilité du panneau suppose qu'il soit réellement perceptible le jour des faits — panneau masqué par la végétation, illisible, peinture effacée ou fin de zone non signalisée. Vérifier le lieu, photographier le panneau et croiser avec l'arrêté municipal avant tout envoi de lettre.",
    reglesDetection: [{ type: "texteContient", motif: "stationnement" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule immatriculé {plaque}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié le {date} pour stationnement au lieu dit {lieu}.

L'interdiction invoquée n'était pas perceptible le jour des faits : le panneau était masqué par la végétation, illisible ou ne signalait pas la fin de zone, de sorte qu'un conducteur diligent ne pouvait en prendre connaissance.

En application de l'article R. 411-25 du Code de la route et de l'article L. 2213-1 du Code général des collectivités territoriales, une prescription de stationnement n'est opposable que si elle résulte d'un arrêté publié et d'une signalisation fidèle et perceptible. En conséquence, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-stationnement-travaux",
    typeInfraction: "AMENDE",
    titreFaille:
      "Stationnement en zone de travaux : gêne imputable au chantier",
    articleLoi: "art. R.411-25 CR ; L.2213-1 CGCT",
    source: "Legifrance (mêmes textes que faille-panneau-non-conforme)",
    regle:
      "En zone de travaux, la signalisation de chantier peut justifier le stationnement reproché ou rendre l'infraction inexigible. Vérifier les dates d'occupation de la voie et la signalisation en place (preuve TRAVAUX récupérée automatiquement à l'analyse) avant de retenir ce motif.",
    reglesDetection: [
      { type: "texteContient", motif: "travaux" },
      { type: "travauxPresents" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule immatriculé {plaque}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié le {date} pour stationnement au lieu dit {lieu}.

L'emplacement se trouvait en zone de travaux : l'occupation de la voie résultait du chantier en cours, et la signalisation en place ne comportait aucune interdiction de stationnement régulièrement matérialisée par un arrêté.

En application de l'article R. 411-25 du Code de la route et de l'article L. 2213-1 du Code général des collectivités territoriales, une prescription de stationnement n'est opposable que si elle résulte d'un arrêté publié et d'une signalisation fidèle. En conséquence, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  {
    id: "faille-stationnement-lieu",
    typeInfraction: "AMENDE",
    titreFaille:
      "Stationnement : place de stationnement non identifiée sur l'avis",
    articleLoi: "art. 429, 537 et 43 CPP",
    source: "Legifrance (mêmes textes que faille-lieu-imprecis)",
    regle:
      "L'avis doit permettre d'identifier la place et le lieu exact de l'infraction. Place non balisée, adresse absente ou lieu non repris sur l'avis = difficulté à vérifier le bien-fondé. Vérifier l'extraction du lieu (OCR) et décrire la place avant retenue.",
    reglesDetection: [{ type: "champAbsent", champ: "lieu" }],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de contravention n° {num_pv} qui m'a été notifié.

Le stationnement reproché n'est pas identifié avec une précision suffisante sur l'avis ({lieu}) : la place n'est pas balisée, l'adresse n'est pas mentionnée ou le lieu n'est pas repris, ce qui rend impossible la vérification de l'infraction alléguée.

En application des articles 429, 537 et 43 du Code de procédure pénale, l'acte de poursuite doit mentionner les circonstances précises de l'infraction, au nombre desquelles le lieu exact de sa commission. En conséquence, je vous demande de bien vouloir annuler la contravention n° {num_pv} et m'exonérer du paiement de l'amende qui m'est réclamée.`,
  },
  // --- Pack 3F / 48SI (Télérecours Citoyens) — contestation des décisions de
  // suspension préfectorale (« 3F ») et d'invalidation pour solde nul (48SI).
  // 4 d'entre elles sont injectées en ACTIVE à la synchronisation (décision
  // produit 2026-10-07, `FAILLES_PACK_ACTIVES`) ; les 2 autres (incompétence,
  // stage) restent en PROPOSEE : activation admin uniquement. Toutes portent le
  // modèle de référé-suspension (art. L. 521-1 CJA). Sources non confirmées
  // marquées `verifiee: false` (décision D2) ; la citation « arrêt Sebaoun »
  // demandée est introuvable sur Légifrance/Judilibre et n'est donc PAS versée
  // en base (anti-hallucination, cf. FAILLES.md §Pack).
  {
    id: "faille-3f-delai-retention",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "Suspension d'urgence (3F) prononcée hors délai de 72 heures suivant le contrôle alors que le permis a été retenu",
    articleLoi: "art. L. 224-2 (I A, I et III) du Code de la route",
    source:
      "Légifrance (L. 224-2) — mêmes textes que faille-suspension-delai-notification-72h",
    regle:
      "La suspension d'urgence de l'article L. 224-2 du Code de la route doit être prononcée dans les 72 heures suivant la rétention du permis — 120 heures lorsque les vérifications prévues aux articles L. 234-4 à L. 234-6 et L. 235-2 ont été effectuées. À défaut de décision dans ce délai, le permis est remis à la disposition de l'intéressé (III), sans préjudice de l'application ultérieure des articles L. 224-7 à L. 224-9 ; la rétention du permis au-delà de ce délai est alors irrégulière.",
    reglesDetection: [
      {
        type: "delaiDepasse",
        limiteHeures: 72,
        siChamp: { champ: "motif", valeur: "vitesse" },
        docType: "3F",
      },
      {
        type: "delaiDepasse",
        limiteHeures: 120,
        siChamp: { champ: "motif", valeur: "alcool" },
        docType: "3F",
      },
      {
        type: "delaiDepasse",
        limiteHeures: 120,
        siChamp: { champ: "motif", valeur: "stup" },
        docType: "3F",
      },
    ],
    jurisprudence: [
      {
        reference: "CE, 19 juin 2025, n° 488037, inédit",
        juridiction: "Conseil d'État",
        url: "https://www.conseil-etat.fr/fr/arianeweb/CE/decision/2025-06-19/488037",
        verifiee: true,
        resume:
          "Rappelle le cadre de l'article L. 224-2 dans un litige de suspension : prononciation dans les 72 heures (120 heures selon les vérifications), durée maximale de six mois et remise du permis à disposition à défaut de décision dans le délai (III).",
      },
      {
        reference: "CE, 2 février 2011, n° 327760, au Lebon",
        juridiction: "Conseil d'État",
        url: "https://www.conseil-etat.fr/fr/arianeweb/CE/decision/2011-02-02/327760",
        verifiee: true,
        resume:
          "La suspension prononcée alors que les conditions des articles L. 224-2 et L. 224-7 ne sont pas réunies est illégale et constitue une faute engageant la responsabilité de l'État, sans qu'une faute lourde soit exigée.",
      },
    ],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

Cette décision a été prononcée au-delà du délai impératif de soixante-douze heures — ou de cent vingt heures lorsque les vérifications prévues par l'article L. 224-2 ont été effectuées — à compter de la rétention de mon permis, alors que celui-ci m'avait été retiré.

En application de l'article L. 224-2 du Code de la route, la suspension d'urgence devait être prononcée dans ces délais ; à défaut, aux termes de son III, mon permis de conduire devait m'être remis à disposition, sans préjudice de l'application ultérieure des articles L. 224-7 à L. 224-9.

En conséquence, je vous demande de bien vouloir retirer la décision de suspension prise à mon encontre.`,
    templateRefere: REFERE_SUSPENSION_PACK,
  },
  {
    id: "faille-3f-defaut-motivation",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "Arrêté de suspension (3F) ne mentionnant ni le taux d'alcoolémie ni la vitesse retenue (défaut de motivation factuelle)",
    articleLoi:
      "art. L. 211-2 et L. 211-5 du Code des relations entre le public et l'administration",
    source: "Légifrance (CRPA) — mêmes textes que faille-suspension-motivation-insuffisante",
    regle:
      "L'arrêté individuel défavorable doit énoncer les considérations de fait et de droit qui en constituent le fondement : la mesure objective qui fonde la sanction (taux d'alcoolémie, vitesse retenue, date et lieu du contrôle) doit figurer dans la décision. Un arrêté qui ne reproduit ni le taux ni la vitesse ne permet pas de comprendre les motifs de la décision et est entaché d'insuffisance de motivation.",
    reglesDetection: [
      {
        type: "et",
        regles: [
          { type: "texteAbsent", motif: "alcoolémie" },
          { type: "texteAbsent", motif: "km/h" },
        ],
        docType: "3F",
      },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

L'arrêté de suspension ne mentionne ni le taux d'alcoolémie qui m'est reproché, ni la vitesse retenue à l'encontre de mon véhicule, alors que ces mesures objectives constituent le seul fondement factuel de la décision.

En application des articles L. 211-2 et L. 211-5 du Code des relations entre le public et l'administration, une décision individuelle défavorable doit comporter l'énoncé des considérations de droit et de fait qui en constituent le fondement, de façon à permettre à l'intéressé d'en comprendre le sens et la portée et d'en contester la légalité. Un arrêté qui ne reproduit aucune mesure objective ne satisfait pas à cette exigence.

En conséquence, je vous demande de bien vouloir annuler la décision de suspension prise à mon encontre.`,
    templateRefere: REFERE_SUSPENSION_PACK,
  },
  {
    id: "faille-3f-incompetence",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "Arrêté de suspension (3F) signé par le secrétaire général sans délégation de signature expresse (incompétence)",
    articleLoi:
      "art. L. 224-2 du Code de la route (compétence du préfet) ; principes généraux sur la délégation de signature",
    source: "Légifrance (art. L. 224-2) ; principes généraux sur la délégation de signature",
    regle:
      "La décision de suspension relève de la compétence du préfet (art. L. 224-2 du Code de la route). Un signataire autre que le préfet — secrétaire général, sous-préfet — ne peut la signer qu'en vertu d'une délégation de signature expresse et couvrant l'acte. À défaut de délégation expresse, l'arrêté est entaché d'incompétence et annulable.",
    reglesDetection: [
      {
        type: "et",
        regles: [
          { type: "texteContient", motif: "secrétaire général" },
          { type: "texteAbsent", motif: "délégation" },
        ],
        docType: "3F",
      },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle le préfet a prononcé la suspension de mon permis de conduire.

Cette décision a été signée par le secrétaire général, sans que soit mentionnée aucune délégation de signature l'y autorisant, alors que la compétence de prononcer la suspension appartient au préfet.

En application de l'article L. 224-2 du Code de la route et des principes généraux régissant la délégation de signature, un acte administratif ne peut être signé au nom d'un autorité par un autre que lui sans délégation expresse couvrant l'acte ; à défaut, l'acte est entaché d'incompétence.

En conséquence, je vous demande de bien vouloir annuler la décision de suspension prise à mon encontre pour incompétence du signataire.`,
    templateRefere: REFERE_SUSPENSION_PACK,
  },
  {
    id: "faille-48si-defaut-info",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "48 SI : décision d'invalidation ne récapitulant pas les précédents retraits ayant concouru au solde nul (défaut d'information)",
    articleLoi: "art. L. 223-3 du Code de la route",
    source: "Légifrance (art. L. 223-3) ; service-public.fr (invalidation solde nul)",
    regle:
      "Lorsque le retrait aboutit à un solde nul, le ministre de l'Intérieur notifie la décision par lettre recommandée avec avis de réception ; cette lettre doit récapituler les précédents retraits ayant concouru au solde nul, prononcer l'invalidation et enjoindre de restituer le permis dans les dix jours. Une lettre qui n'accomplit pas cette information permettant de contrôler le calcul du solde nul est irrégulière.",
    reglesDetection: [
      {
        type: "et",
        regles: [
          { type: "texteAbsent", motif: "récapitul" },
          { type: "texteAbsent", motif: "précédents retraits" },
        ],
        docType: "48SI",
      },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle il m'a été notifié l'invalidation de mon permis de conduire pour solde de points nul.

La décision ne récapitule pas les précédents retraits de points ayant concouru au solde nul que l'administration entend me opposer. Elle ne me permet donc pas de contrôler le calcul aboutissant à ce prétendu solde nul, ni d'en vérifier l'exactitude.

En application des articles L. 223-3 et L. 223-1 du Code de la route, la décision notifiant le retrait aboutissant à un nombre nul doit informer le titulaire du permis de manière complète : récapituler les précédents retraits ayant concouru au solde nul, prononcer l'invalidation du permis de conduire et enjoindre de le restituer au préfet dans un délai de dix jours francs. Cette formalité substantielle, qui conditionne la régularité de la décision, n'a pas été respectée.

En conséquence, je vous demande de bien vouloir retirer la décision d'invalidation prise à mon encontre.`,
    templateRefere: REFERE_SUSPENSION_PACK,
  },
  {
    id: "faille-48si-plafond-8pts",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "48 SI : cumul de retraits de points le même jour dépassant le plafond légal de huit points",
    articleLoi: "art. L. 223-2 et R. 223-2 du Code de la route",
    source: "Légifrance (art. L. 223-2 et R. 223-2)",
    regle:
      "Lorsque plusieurs infractions entraînant retrait de points sont commises simultanément, les retraits se cumulent dans la limite de huit points — deux tiers du nombre maximal de douze points (art. L. 223-2 et R. 223-2 du Code de la route). Un relevé intégral qui fait ressortir un cumul supérieur à huit points pour des infractions simultanées excède le plafond légal.",
    reglesDetection: [
      {
        type: "valeurSuperieure",
        champ: "pointsRetiresMemesDate",
        seuil: 8,
        docType: "48SI",
      },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle il m'a été notifié l'invalidation de mon permis de conduire pour solde de points nul.

Les retraits de points pris en compte pour constater ce solde nul dépassent le plafond légal de huit points applicable aux infractions commises simultanément. La somme des retraits excédant ce plafond, le calcul du solde nul sur lequel repose la décision est erroné et la privation de mon permis de conduire infondée.

En application des articles L. 223-2 et R. 223-2 du Code de la route, dans le cas où plusieurs infractions entraînant retrait de points sont commises simultanément, les retraits se cumulent dans la limite de huit points. Tout retrait excédant ce plafond est illégal et ne peut concourir à l'invalidation de mon permis.

En conséquence, je vous demande de bien vouloir revoir le calcul des points retirés, reconstituer le solde réel de mon permis de conduire et retirer la décision d'invalidation prise à mon encontre.`,
    templateRefere: REFERE_SUSPENSION_PACK,
  },
  {
    id: "faille-48si-stage-avant-notification",
    typeInfraction: "SUSPENSION",
    titreFaille:
      "48 SI notifiée alors que le stage de récupération avait déjà été suivi (points non recrédités avant invalidation)",
    articleLoi: "art. L. 223-1 et L. 223-6 du Code de la route",
    source: "Légifrance (art. L. 223-1 et L. 223-6)",
    regle:
      "Le stage de sensibilisation à la sécurité routière suivi avec succès ouvre droit à la récupération de quatre points (art. L. 223-6 du Code de la route) ; le préfet procède à la reconstitution des points dans le mois de la réception de l'attestation. L'attestation de stage délivrée avant la notification de la décision de solde nul doit donc être créditée préalablement : un solde reconstitué n'est plus nul et l'invalidation cesse d'être justifiée.",
    reglesDetection: [
      {
        type: "datePrealable",
        champ: "dateStage",
        reference: "dateNotification",
        docType: "48SI",
      },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la décision n° {num_pv} en date du {date} par laquelle il m'a été notifié l'invalidation de mon permis de conduire pour solde de points nul.

Le stage de sensibilisation à la sécurité routière que j'ai suivi avait été accompli antérieurement à la notification de la décision contestée. L'attestation correspondante ouvrait droit à la récupération de quatre points, qui devaient être recrédités sur mon permis avant que ne soit constaté un quelconque solde nul.

En application des articles L. 223-6 et L. 223-1 du Code de la route, l'attestation délivrée à l'issue du stage donne droit à la récupération de quatre points, le préfet procédant à la reconstitution des points dans le délai d'un mois à compter de la réception de l'attestation ; le solde de points devant être apprécié après cette reconstitution, l'invalidation notifiée ne peut être maintenue.

En conséquence, je vous demande de bien vouloir recréditer les points ouverts par mon stage, reconstituer mon solde de points et retirer la décision d'invalidation prise à mon encontre.`,
    templateRefere: REFERE_SUSPENSION_PACK,
  },
  // ── FPS — forfait de post-stationnement (phase B) ─────────────────────────
  // 13 failles sourcées sur le CGCT (articles + identifiants Légifrance).
  // Le RAPO est obligatoire (R. 2333-120-13) ; le tribunal compétent est le
  // TSP (L. 2333-87-3, ex-CCSP). Les 5 failles #6/#7/#8/#9/#12 reposent sur un
  // fait et/ou un arrêté local : le régime général (L. 2333-87) est cité, et
  // l'arrêté local doit être confirmé par le juriste (jamais inventé).
  {
    id: "faille-fps-01-mentions-avis",
    typeInfraction: "AMENDE",
    titreFaille:
      "Avis de forfait de post-stationnement sans mentions obligatoires",
    articleLoi: "art. R. 2333-120-4 et R. 2333-120-8 à R. 2333-120-10 du CGCT",
    source:
      "Légifrance — art. R. 2333-120-4 ; R. 2333-120-8 à R. 2333-120-10 (CGCT)",
    regle:
      "L'avis de paiement du forfait de post-stationnement doit comporter les mentions obligatoires prévues par l'article R. 2333-120-4 du CGCT (autorité émettrice, identification du véhicule, montant, délai et modalités de paiement et de contestation). Leur absence ou inexactitude entache l'avis d'irrégularité et justifie son annulation.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "mentionsAvisFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule immatriculé {plaque}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

L'avis de paiement contesté ne comporte pas l'ensemble des mentions obligatoires prescrites par l'article R. 2333-120-4 du CGCT, notamment les indications relatives à l'autorité émettrice, à l'identification du véhicule et aux modalités de contestation. Cette irrégularité entache l'avis d'illégalité.

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps} qui m'est réclamé.

Pièces jointes : copie de l'avis de paiement n° {numAvisFps} et copie du certificat d'immatriculation.`,
  },
  {
    id: "faille-fps-02-erreur-plaque",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement notifié sur une plaque ou un véhicule erroné",
    articleLoi: "art. L. 2333-87 et R. 2333-120-13 du CGCT",
    source:
      "Légifrance — art. L. 2333-87 (LEGIARTI000049919622) ; R. 2333-120-13 (LEGIARTI000030622745)",
    regle:
      "Le forfait de post-stationnement est dû par le titulaire du certificat d'immatriculation du véhicule (art. L. 2333-87 CGCT). Une erreur sur l'identification du véhicule ou sur sa plaque d'immatriculation prive l'avis de base légale.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "erreurPlaqueFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

L'avis identifie un véhicule ou une plaque d'immatriculation qui ne correspond pas au véhicule dont je suis titulaire ({plaque}). Le forfait de post-stationnement n'étant dû que par le titulaire du certificat d'immatriculation du véhicule concerné (art. L. 2333-87 du CGCT), l'avis contesté repose sur une identification erronée et doit être annulé.

En application de l'article R. 2333-120-13 du CGCT, je joins à mon recours la copie de l'avis contesté et la copie du certificat d'immatriculation de mon véhicule.

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps}.`,
  },
  {
    id: "faille-fps-03-redevance-payee",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement émis alors que la redevance était réglée",
    articleLoi: "art. L. 2333-87 (II) du CGCT",
    source: "Légifrance — art. L. 2333-87 (LEGIARTI000049919622)",
    regle:
      "Le forfait de post-stationnement n'est dû que lorsque la redevance de stationnement n'a pas été acquittée (art. L. 2333-87 CGCT). La preuve du paiement (ticket, application mobile, abonnement) fait obstacle au forfait.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "redevancePayeeFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

J'avais acquitté la redevance de stationnement pour la période concernée, au moyen d'un ticket, d'une application mobile ou d'un abonnement, comme en attestent les pièces jointes. Le forfait de post-stationnement n'étant dû que lorsque la redevance n'a pas été réglée (art. L. 2333-87 du CGCT), l'avis contesté est sans objet.

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps} qui m'est réclamé.

Pièces jointes : preuve de paiement de la redevance, copie de l'avis n° {numAvisFps} et copie du certificat d'immatriculation.`,
  },
  {
    id: "faille-fps-04-vehicule-vendu",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement notifié après la cession du véhicule",
    articleLoi: "art. L. 2333-87 (VII) et R. 2333-120-13 du CGCT",
    source:
      "Légifrance — art. L. 2333-87 (LEGIARTI000049919622) ; R. 2333-120-13 (LEGIARTI000030622745)",
    regle:
      "Le redevable est le titulaire du certificat d'immatriculation ; en cas de cession du véhicule antérieure à l'avis et enregistrée au système d'immatriculation des véhicules, l'acquéreur devient redevable (art. L. 2333-87, VII CGCT). La déclaration de cession et son accusé d'enregistrement écartent la responsabilité du vendeur.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "vehiculeVenduVoleFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

J'ai cédé le véhicule concerné avant la date de l'avis contesté ; la déclaration de cession et son accusé d'enregistrement au système d'immatriculation des véhicules figurent parmi les pièces jointes. Le redevable étant, après cession, l'acquéreur du véhicule (art. L. 2333-87, VII du CGCT), le forfait ne peut m'être réclamé.

En application de l'article R. 2333-120-13 du CGCT, je joins la copie de l'avis contesté, la déclaration de cession du véhicule et son accusé d'enregistrement.

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps}.`,
  },
  {
    id: "faille-fps-05-vehicule-vole",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement sur un véhicule volé ou une plaque usurpée",
    articleLoi: "art. L. 2333-87 du CGCT",
    source: "Légifrance — art. L. 2333-87 (LEGIARTI000049919622)",
    regle:
      "Le forfait de post-stationnement suppose que le véhicule identifié se trouvait sous la garde de son titulaire ; le vol du véhicule ou l'usurpation de sa plaque d'immatriculation, établis par une plainte, écartent la responsabilité du titulaire (art. L. 2333-87 CGCT ; fait à établir).",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "vehiculeVenduVoleFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

À la date des faits, mon véhicule avait été volé (ou sa plaque d'immatriculation usurpée), comme l'atteste la plainte déposée et jointe au présent recours. Le véhicule n'étant plus sous ma garde, le forfait de post-stationnement ne peut m'être imputé (art. L. 2333-87 du CGCT).

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps} qui m'est réclamé.

Pièces jointes : copie de la plainte, copie de l'avis n° {numAvisFps} et copie du certificat d'immatriculation.`,
  },
  {
    id: "faille-fps-06-carte-mobilite-inclusion",
    typeInfraction: "AMENDE",
    titreFaille:
      "Stationnement sur emplacement réservé avec une carte mobilité inclusion valide",
    articleLoi: "art. L. 2333-87 du CGCT (gratuité selon arrêté local)",
    source:
      "Légifrance — art. L. 2333-87 (LEGIARTI000049919622) ; gratuité CMI selon arrêté local (à confirmer)",
    regle:
      "Les véhicules dont le titulaire dispose d'une carte mobilité inclusion portant la mention « stationnement » bénéficient de la gratuité sur les emplacements réservés, dans les conditions fixées par l'arrêté local. La carte valide fait obstacle au forfait (régime de l'art. L. 2333-87 CGCT). ⚠️ arrêté local à confirmer par le juriste.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "carteMobiliteFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

Mon véhicule était stationné sur un emplacement réservé aux personnes titulaires de la carte mobilité inclusion portant la mention « stationnement », dont je dispose et dont la copie est jointe. Le stationnement étant gratuit dans cette situation, le forfait contesté est infondé (régime de l'art. L. 2333-87 du CGCT).

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps} qui m'est réclamé.

Pièces jointes : copie de la carte mobilité inclusion, copie de l'avis n° {numAvisFps} et copie du certificat d'immatriculation.`,
  },
  {
    id: "faille-fps-07-abonnement-resident",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement alors qu'un abonnement résident était valide",
    articleLoi: "art. L. 2333-87 du CGCT (abonnement résident selon arrêté local)",
    source:
      "Légifrance — art. L. 2333-87 (LEGIARTI000049919622) ; abonnement résident selon arrêté local (à confirmer)",
    regle:
      "Le stationnement des résidents peut être couvert par un abonnement délivré par la commune selon l'arrêté local ; un abonnement valide fait obstacle au forfait (régime de l'art. L. 2333-87 CGCT). ⚠️ arrêté local à confirmer par le juriste.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "abonnementResidentFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

Je bénéficiais, à la date des faits, d'un abonnement résident valide pour la zone concernée, dont la copie est jointe. Ce stationnement étant couvert par mon abonnement, le forfait contesté est infondé (régime de l'art. L. 2333-87 du CGCT).

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps} qui m'est réclamé.

Pièces jointes : copie de l'abonnement résident, copie de l'avis n° {numAvisFps} et copie du certificat d'immatriculation.`,
  },
  {
    id: "faille-fps-08-signalisation-insuffisante",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement sur un emplacement sans signalisation suffisante",
    articleLoi: "art. L. 2333-87 du CGCT (signalisation selon arrêté local)",
    source:
      "Légifrance — art. L. 2333-87 (LEGIARTI000049919622) ; signalisation selon arrêté local (à confirmer)",
    regle:
      "Le caractère payant d'un emplacement doit être signalé de manière suffisante selon l'arrêté local ; à défaut, le forfait est inopposable au titulaire (régime de l'art. L. 2333-87 CGCT). ⚠️ arrêté local à confirmer par le juriste.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "signalisationFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

L'emplacement sur lequel mon véhicule était stationné ({lieu}) ne comportait aucune signalisation suffisante permettant d'établir que le stationnement y était payant. Le caractère payant de l'emplacement ne m'étant pas opposable, le forfait contesté est infondé (régime de l'art. L. 2333-87 du CGCT).

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps} qui m'est réclamé.

Pièces jointes : copie de l'avis n° {numAvisFps}, copie du certificat d'immatriculation et photographies du lieu.`,
  },
  {
    id: "faille-fps-09-horodateur-panne",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement alors qu'aucun moyen de paiement n'était disponible",
    articleLoi: "art. L. 2333-87 du CGCT",
    source: "Légifrance — art. L. 2333-87 (LEGIARTI000049919622)",
    regle:
      "Le forfait suppose la possibilité effective de s'acquitter de la redevance ; l'indisponibilité de tout moyen de paiement (horodateur en panne, application hors service) fait obstacle au forfait (régime de l'art. L. 2333-87 CGCT ; fait à établir).",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "horodateurFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

Au moment des faits, aucun moyen de paiement de la redevance n'était disponible : l'horodateur était hors service et l'application de paiement ne permettait pas de régler le stationnement. L'impossibilité de payer la redevance fait obstacle au forfait contesté (régime de l'art. L. 2333-87 du CGCT).

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps} qui m'est réclamé.

Pièces jointes : copie de l'avis n° {numAvisFps}, copie du certificat d'immatriculation et éléments attestant l'indisponibilité du moyen de paiement.`,
  },
  {
    id: "faille-fps-10-notification-mauvaise-adresse",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement notifié à une adresse erronée",
    articleLoi: "art. R. 2333-120-8 à R. 2333-120-10 du CGCT",
    source:
      "Légifrance — art. R. 2333-120-8 à R. 2333-120-10 (CGCT) ; R. 2333-120-9 (LEGIARTI000039066466)",
    regle:
      "L'avis de paiement doit être délivré au titulaire du certificat d'immatriculation ; une notification adressée à une adresse erronée, faute de délivrance régulière, prive le forfait d'opposabilité (art. R. 2333-120-8 à R. 2333-120-10 CGCT).",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "adresseFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

L'avis de paiement contesté ne m'a pas été régulièrement délivré : il a été adressé à une adresse qui n'est pas la mienne. À défaut de délivrance régulière au titulaire du certificat d'immatriculation (art. R. 2333-120-8 à R. 2333-120-10 du CGCT), le forfait ne m'est pas opposable.

En conséquence, je vous demande de bien vouloir annuler le forfait de post-stationnement n° {numAvisFps} qui m'est réclamé.

Pièces jointes : copie de l'avis n° {numAvisFps} et justificatif de domicile.`,
  },
  {
    id: "faille-fps-11-majoration-irreguliere",
    typeInfraction: "AMENDE",
    titreFaille:
      "Majoration du forfait de post-stationnement notifiée irrégulièrement",
    articleLoi: "art. L. 2333-87 (IV) et R. 2333-120-33 du CGCT",
    source:
      "Légifrance — art. L. 2333-87 (LEGIARTI000049919622) ; R. 2333-120-33 (LEGIARTI000035976477)",
    regle:
      "La majoration du forfait suppose un FPS demeuré impayé à l'expiration du délai de trois mois et une notification régulière de l'avertissement ; à défaut, la majoration est irrégulière (art. L. 2333-87, IV et R. 2333-120-33 CGCT).",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "majoré", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "majorationFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste la majoration appliquée au forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

La majoration contestée ne m'a pas été notifiée dans des conditions régulières, de sorte que je n'ai pas été mis en mesure de m'en acquitter ni de la contester utilement. Or la majoration suppose un forfait demeuré impayé à l'expiration du délai de trois mois et une notification régulière de l'avertissement (art. L. 2333-87, IV et R. 2333-120-33 du CGCT).

En conséquence, je vous demande de bien vouloir annuler la majoration appliquée et ramener le montant réclamé à celui du forfait initial.

Pièces jointes : copie de l'avis majoré et de l'avertissement contestés.`,
  },
  {
    id: "faille-fps-12-incoherence-zone-tarif",
    typeInfraction: "AMENDE",
    titreFaille:
      "Montant du forfait de post-stationnement incohérent avec la zone ou le tarif",
    articleLoi: "art. L. 2333-87 (II) du CGCT",
    source: "Légifrance — art. L. 2333-87 (LEGIARTI000049919622)",
    regle:
      "Le forfait ne peut excéder la redevance due pour la durée maximale de stationnement prévue par le barème de la zone (art. L. 2333-87, II CGCT) ; une incohérence de zone ou de tarif entache le montant d'illégalité. ⚠️ barème local à confirmer par le juriste.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "zoneTarifFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

Le montant qui m'est réclamé est incohérent avec la zone de stationnement et le tarif applicables : il excède la redevance due pour la durée maximale de stationnement prévue par le barème de la zone concernée. Le forfait ne pouvant excéder cette redevance (art. L. 2333-87, II du CGCT), le montant contesté est illégal.

En conséquence, je vous demande de bien vouloir annuler ou rectifier le forfait de post-stationnement n° {numAvisFps}.

Pièces jointes : copie de l'avis n° {numAvisFps}, copie du certificat d'immatriculation et justificatifs du tarif applicable.`,
  },
  {
    id: "faille-fps-13-erreur-delais",
    typeInfraction: "AMENDE",
    titreFaille:
      "Forfait de post-stationnement contesté dans les délais légaux (erreur de calcul)",
    articleLoi: "art. R. 2333-120-13 et R. 2333-120-33 du CGCT",
    source:
      "Légifrance — art. R. 2333-120-13 (LEGIARTI000030622745) ; R. 2333-120-33 (LEGIARTI000035976477)",
    regle:
      "Le recours administratif préalable obligatoire s'exerce dans le délai d'un mois à compter de la notification (art. R. 2333-120-13 CGCT) et le recours devant le tribunal du stationnement payant dans le mois suivant le rejet (art. R. 2333-120-33 CGCT) ; ces délais légaux ne peuvent être raccourcis par l'administration.",
    reglesDetection: [
      { type: "texteContient", motif: "post-stationnement", voieProcedure: "FPS" },
      { type: "texteContient", motif: "RAPO", voieProcedure: "FPS" },
      { type: "reponseVrai", champ: "delaisFps", voieProcedure: "FPS" },
    ],
    jurisprudence: [],
    templateLettre: `Je soussigné(e) {nom}, conteste l'avis de paiement du forfait de post-stationnement n° {numAvisFps} du {dateNotifFps} d'un montant de {montant}.

Le délai de recours qui m'a été opposé est erroné : le recours administratif préalable obligatoire s'exerce dans le délai d'un mois à compter de la notification (art. R. 2333-120-13 du CGCT), sans que ce délai puisse être raccourci par l'administration. Mon recours est donc formé dans les délais légaux.

En conséquence, je vous demande de bien vouloir déclarer mon recours recevable et annuler le forfait de post-stationnement n° {numAvisFps}.

Pièces jointes : copie de l'avis n° {numAvisFps}, copie du certificat d'immatriculation et justificatif de la date de notification.`,
  },
];