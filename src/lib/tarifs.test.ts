import { describe, expect, it } from "vitest";

import {
  PRIX_AMENDE,
  PRIX_CONTENTIEUX,
  PRIX_OPTION_LRAR,
  PRIX_SUSPENSION,
  PRIX_SUSP_REP,
  PRIX_SUSP_REP_REFERE,
  PRIX_FPS_RAPO,
  PRIX_FPS_CCSP,
  estOffreContentieux,
  estOffreSuspension,
  estOffreFps,
  offreFpsPourEtape,
  offreDepuisNature,
  kindPaiementAmende,
  libelleMontant,
  libelleMontantCentimes,
  libelleMontantCentimesDossier,
  libelleMontantDossier,
  montantAvecOption,
  prixBase,
  prixBaseAmende,
  prixDossier,
  prixOffre,
  prixOffreBase,
  libelleOffre,
} from "./tarifs";

describe("prixBase", () => {
  it("39 € pour une amende, 199 € pour une suspension", () => {
    expect(prixBase("AMENDE")).toBe(39);
    expect(prixBase("SUSPENSION")).toBe(199);
  });

  it("expose les montants attendus (garde-fou commercial)", () => {
    expect(PRIX_AMENDE).toBe(39);
    expect(PRIX_SUSPENSION).toBe(199);
    expect(PRIX_OPTION_LRAR).toBe(10);
  });
});

describe("montantAvecOption", () => {
  it("n'applique le supplément LRAR que si l'option est cochée", () => {
    expect(montantAvecOption("AMENDE", false)).toBe(39);
    expect(montantAvecOption("SUSPENSION", false)).toBe(199);
  });

  it("ajoute 10 € avec l'option (49 € / 209 €)", () => {
    expect(montantAvecOption("AMENDE", true)).toBe(49);
    expect(montantAvecOption("SUSPENSION", true)).toBe(209);
  });

  it("est strictement supérieure au tarif de base avec l'option", () => {
    expect(montantAvecOption("AMENDE", true)).toBeGreaterThan(prixBase("AMENDE"));
    expect(montantAvecOption("SUSPENSION", true)).toBeGreaterThan(prixBase("SUSPENSION"));
  });
});

describe("libellés", () => {
  it("libelleMontant formate en euros entiers", () => {
    expect(libelleMontant("AMENDE")).toBe("39 €");
    expect(libelleMontant("AMENDE", true)).toBe("49 €");
    expect(libelleMontant("SUSPENSION")).toBe("199 €");
    expect(libelleMontant("SUSPENSION", true)).toBe("209 €");
  });

  it("libelleMontantCentimes formate à la française (virgule)", () => {
    expect(libelleMontantCentimes("AMENDE")).toBe("39,00 €");
    expect(libelleMontantCentimes("AMENDE", true)).toBe("49,00 €");
    expect(libelleMontantCentimes("SUSPENSION")).toBe("199,00 €");
  });
});

describe("offre Suspension & Invalidation (offre unique 199 €)", () => {
  it("le pack REP + référé est inclus dans le tarif suspension (plus de 349 €)", () => {
    expect(prixBase("SUSPENSION")).toBe(199);
    expect(montantAvecOption("SUSPENSION", false)).toBe(199);
    expect(montantAvecOption("SUSPENSION", true)).toBe(209);
  });

  it("estOffreSuspension lit la colonne offre (plus de déduction par montant)", () => {
    expect(estOffreSuspension("SUSP_REP")).toBe(true);
    expect(estOffreSuspension("SUSP_REP_REFERE")).toBe(true);
    expect(estOffreSuspension("AMENDE")).toBe(false);
    expect(estOffreSuspension("CONTENTIEUX")).toBe(false);
    expect(estOffreSuspension(null)).toBe(false);
    expect(estOffreSuspension(undefined)).toBe(false);
  });

  it("l'amende reste étanche : 39 € partout", () => {
    expect(prixBase("AMENDE")).toBe(39);
    expect(montantAvecOption("AMENDE", true)).toBe(49);
    expect(libelleMontant("AMENDE")).toBe("39 €");
  });
});

describe("contentieux contraventionnel (149 €)", () => {
  it("expose le tarif de l'offre contentieux", () => {
    expect(PRIX_CONTENTIEUX).toBe(149);
  });

  it("prixBaseAmende distingue amende simple et contentieux", () => {
    expect(prixBaseAmende("AMENDE_FORFAITAIRE")).toBe(39);
    expect(prixBaseAmende("CONTENTIEUX_CONTRAVENTION")).toBe(149);
    expect(prixBaseAmende(null)).toBe(39);
    expect(prixBaseAmende("INCONNU")).toBe(39);
  });

  it("l'option LRAR ajoute 10 € au contentieux (159 €)", () => {
    expect(prixBaseAmende("CONTENTIEUX_CONTRAVENTION", true)).toBe(159);
  });

  it("prixDossier garde la suspension à 199 € quel que soit le champ voie", () => {
    expect(prixDossier("SUSPENSION", null)).toBe(199);
    expect(prixDossier("SUSPENSION", "CONTENTIEUX_CONTRAVENTION")).toBe(199);
    expect(prixDossier("AMENDE", "CONTENTIEUX_CONTRAVENTION")).toBe(149);
    expect(prixDossier("AMENDE", "AMENDE_FORFAITAIRE", true)).toBe(49);
  });

  it("libellés dossier", () => {
    expect(libelleMontantDossier("AMENDE", "CONTENTIEUX_CONTRAVENTION")).toBe(
      "149 €",
    );
    expect(
      libelleMontantCentimesDossier("AMENDE", "CONTENTIEUX_CONTRAVENTION"),
    ).toBe("149,00 €");
    expect(libelleMontantDossier("SUSPENSION", null)).toBe("199 €");
  });

  it("kindPaiementAmende classe le contentieux à part", () => {
    expect(kindPaiementAmende("CONTENTIEUX_CONTRAVENTION")).toBe("CONTENTIEUX");
    expect(kindPaiementAmende("AMENDE_FORFAITAIRE")).toBe("AMENDE");
    expect(kindPaiementAmende(null)).toBe("AMENDE");
  });

  it("estOffreContentieux lit la colonne offre", () => {
    expect(estOffreContentieux("CONTENTIEUX")).toBe(true);
    expect(estOffreContentieux("AMENDE")).toBe(false);
    expect(estOffreContentieux("SUSP_REP")).toBe(false);
    expect(estOffreContentieux(null)).toBe(false);
  });
});

describe("offres (enum Offre + prixOffre)", () => {
  it("expose les bons prix de base", () => {
    expect(PRIX_SUSP_REP).toBe(149);
    expect(PRIX_SUSP_REP_REFERE).toBe(199);
    expect(prixOffreBase("AMENDE")).toBe(39);
    expect(prixOffreBase("CONTENTIEUX")).toBe(149);
    expect(prixOffreBase("SUSP_REP")).toBe(149);
    expect(prixOffreBase("SUSP_REP_REFERE")).toBe(199);
  });

  it("prixOffre ajoute l'option LRAR (+10 €) sur toutes les offres", () => {
    expect(prixOffre("AMENDE")).toBe(39);
    expect(prixOffre("AMENDE", true)).toBe(49);
    expect(prixOffre("CONTENTIEUX", true)).toBe(159);
    expect(prixOffre("SUSP_REP")).toBe(149);
    expect(prixOffre("SUSP_REP", true)).toBe(159);
    expect(prixOffre("SUSP_REP_REFERE", true)).toBe(209);
  });

  it("deux offres valent 149 € : l'offre ne se déduit plus du montant", () => {
    // CONTENTIEUX et SUSP_REP ont le même prix (149 €) mais sont distinctes.
    expect(prixOffreBase("CONTENTIEUX")).toBe(prixOffreBase("SUSP_REP"));
    expect(estOffreContentieux("SUSP_REP")).toBe(false);
    expect(estOffreSuspension("SUSP_REP")).toBe(true);
  });

  it("libelleOffre rend un libellé clair ou un repli", () => {
    expect(libelleOffre("AMENDE")).toBe("Amende forfaitaire");
    expect(libelleOffre("CONTENTIEUX")).toBe("Amende de 4e ou 5e classe");
    expect(libelleOffre("SUSP_REP")).toBe("Recours en annulation");
    expect(libelleOffre("SUSP_REP_REFERE")).toBe("Recours en annulation + référé urgence");
    expect(libelleOffre(null)).toBe("Offre à préciser");
    expect(libelleOffre("INCONNU")).toBe("Offre à préciser");
  });
});

describe("FPS — offres stationnement payant", () => {
  it("RAPO et CCSP à 29 € chacun", () => {
    expect(PRIX_FPS_RAPO).toBe(29);
    expect(PRIX_FPS_CCSP).toBe(29);
    expect(prixOffreBase("FPS_RAPO")).toBe(29);
    expect(prixOffreBase("FPS_CCSP")).toBe(29);
    expect(prixOffre("FPS_RAPO", true)).toBe(39);
  });

  it("le prix d'un dossier FPS est celui du RAPO (29 €), pas 39 €", () => {
    expect(prixBaseAmende("FPS")).toBe(29);
    expect(prixDossier("AMENDE", "FPS")).toBe(29);
    expect(libelleMontantDossier("AMENDE", "FPS")).toBe("29 €");
    expect(prixDossier("AMENDE", "FPS", true)).toBe(39);
  });

  it("estOffreFps lit la colonne offre", () => {
    expect(estOffreFps("FPS_RAPO")).toBe(true);
    expect(estOffreFps("FPS_CCSP")).toBe(true);
    expect(estOffreFps("AMENDE")).toBe(false);
    expect(estOffreFps("CONTENTIEUX")).toBe(false);
    expect(estOffreFps(null)).toBe(false);
  });

  it("offreFpsPourEtape : CCSP seulement après refus ou silence", () => {
    expect(offreFpsPourEtape("REFUS_OU_SILENCE")).toBe("FPS_CCSP");
    expect(offreFpsPourEtape("ATTENTE_REPONSE")).toBe("FPS_RAPO");
    expect(offreFpsPourEtape("A_ENVOYER")).toBe("FPS_RAPO");
    expect(offreFpsPourEtape(null)).toBe("FPS_RAPO");
  });
});

describe("offreDepuisNature (parcours public /deposer)", () => {
  it("mappe la nature du document vers l'offre à vendre", () => {
    expect(offreDepuisNature("AMENDE")).toBe("AMENDE");
    expect(offreDepuisNature("CONTENTIEUX")).toBe("CONTENTIEUX");
    expect(offreDepuisNature("FPS")).toBe("FPS_RAPO");
    expect(offreDepuisNature("SUSPENSION")).toBe("SUSP_REP_REFERE");
  });

  it("repli sûr : nature absente ou inconnue → amende simple (39 €)", () => {
    expect(offreDepuisNature(null)).toBe("AMENDE");
    expect(offreDepuisNature(undefined)).toBe("AMENDE");
    expect(offreDepuisNature("INCONNU")).toBe("AMENDE");
  });

  it("le prix suit la nature (contentieux 149 €, FPS 29 €, jamais 39 €)", () => {
    expect(prixOffre(offreDepuisNature("CONTENTIEUX"))).toBe(149);
    expect(prixOffre(offreDepuisNature("FPS"))).toBe(29);
    expect(prixOffre(offreDepuisNature("AMENDE"))).toBe(39);
    expect(prixOffre(offreDepuisNature("SUSPENSION"))).toBe(199);
  });
});
