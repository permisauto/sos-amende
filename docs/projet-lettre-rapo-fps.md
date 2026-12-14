# Projet de lettre — RAPO FPS (à valider par le juriste)

> **Statut : brouillon de travail.** Ce document n'est **pas** utilisé par le
> moteur de génération : aucun article n'y est affirmé comme certain. Le juriste
> doit vérifier chaque référence sur Légifrance, compléter les emplacements
> `[…]`, puis créer/valider le modèle de lettre dans l'administration
> (« Bibliothèque juridique »). Tant qu'il n'est pas validé (`ACTIVE` avec
> règle + modèle), aucune lettre n'est générée automatiquement.

## 1. Variables disponibles

Ces variables sont remplies par le dossier (questionnaire FPS + OCR) :

- `{nom}` — nom du destinataire
- `{plaque}` — immatriculation
- `{num_pv}` — numéro d'avis / référence (`numAvisFps` à défaut `num_pv`)
- `{date}` — date de l'avis
- `{montant}` — montant de la redevance
- champs FPS : `dateNotifFps`, `organismeFps`, `numAvisFps`, `faitsFps`,
  `redevancePayeeFps`, `vehiculeVenduVoleFps`

## 2. Modèle de lettre (texte)

```
{nom}
{adresse}

À l'attention de : {organismeFps}
Objet : Recours administratif préalable obligatoire (RAPO) contre l'avis de
forfait de post-stationnement n° {numAvisFps} du {date}
Lettre recommandée avec accusé de réception

Madame, Monsieur,

Je soussigné(e) {nom}, titulaire du certificat d'immatriculation du véhicule
immatriculé {plaque}, conteste l'avis de forfait de post-stationnement
n° {numAvisFps} du {date} d'un montant de {montant}, qui m'a été notifié le
{dateNotifFps}.

EXPOSÉ DES FAITS

{faitsFps}

[Le juriste complète ici les faits et pièces qui fondent le recours :
paiement déjà effectué (ticket/application/abonnement), véhicule vendu ou volé,
plaque usurpée, signalisation insuffisante, horodateur en panne, erreur de zone
ou de tarif, notification irrégulière…]

MOYENS

[MOTIFS À COMPLÉTER PAR LE JURISTE — voir §3 « Références à vérifier ».
Ne pas citer un article non vérifié.]

Par ces motifs, je vous demande de bien vouloir annuler la redevance de
{montant} qui m'est réclamée.

Je vous prie d'agréer, Madame, Monsieur, l'expression de mes salutations
distinguées.

{nom}
Signature

Pièces jointes :
- Copie de l'avis de forfait de post-stationnement n° {numAvisFps}
- [autres pièces versées par le client — voir la liste des preuves du dossier]
```

## 3. Références à vérifier par le juriste (ne pas considérer comme acquises)

> ⚠️ L'assistant n'est pas juriste et **n'a pas pu vérifier ces références**.
> Chacune doit être confirmée sur Légifrance avant d'être insérée dans la
> lettre. Si une référence n'est pas confirmée, la laisser hors de la lettre.

Pistes à contrôler (thèmes, pas de citation validée) :

- **Régime du forfait de post-stationnement** : Code général des collectivités
  territoriales (CGCT), dispositions relatives au FPS — *numéros d'articles à
  confirmer*.
- **Recours administratif préalable obligatoire (RAPO)** : CGCT, partie
  réglementaire — *article et délai à confirmer*.
- **Recours devant la Commission du contentieux du stationnement payant (CCSP)**
  : CGCT, partie réglementaire — *article, délai et modalités à confirmer*.
- **Majoration de la redevance à défaut de paiement** : *taux et minimum
  (20 % / 50 € dans la configuration produit) à confirmer*.
- **Preuve du paiement de la redevance** (ticket, application, abonnement) et
  **véhicule vendu / volé / plaque usurpée** : moyens de fait, à rattacher à la
  règle applicable du FPS.

Questions à trancher par le juriste :
1. Les articles exacts du CGCT applicables au RAPO et au CCSP (législatif et
   réglementaire) et le délai exact de chacun.
2. La formulation des moyens selon les faits (paiement, cession, vol, panne,
   signalisation) et les pièces exigées.
3. Le texte de l'encadré « À savoir avant de contester » (déjà affiché via
   `src/lib/fps-encadre.ts`) : valider le fond, notamment 20 % / 50 € / 3 mois.

## 4. Ce que fera le juriste dans l'application

1. Vérifier les références (§3).
2. Rédiger la **règle dégagée** et le **modèle de lettre** complet (avec les
   articles confirmés) dans la bibliothèque juridique.
3. Activer la faille (`PROPOSEE → ACTIVE`) via l'administration.
   À partir de là seulement, le moteur pourra proposer et générer la lettre.

Aucune donnée juridique n'est écrite en base par ce document.
