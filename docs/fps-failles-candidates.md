# Failles FPS — candidates à valider (phase B)

Source d'import : `src/data/fps-failles-candidates.json`.

**Statut de toutes ces entrées : `PROPOSEE`** (jamais utilisées par le moteur tant
qu'elles ne sont pas validées). **Aucun article de loi ni jurisprudence n'est
rédigé** : `source` = « à fournir », champs `articleLoi`/`regle`/`templateLettre`
vides. Le juriste doit, pour chaque piste, fournir la source et rédiger le
fondement avant toute activation.

## Pistes d'analyse

| # | Piste | Source à fournir |
|---|-------|------------------|
| 1 | Mentions manquantes ou erronées sur l'avis de FPS | |
| 2 | Erreur de plaque ou d'identification du véhicule | |
| 3 | Redevance payée par ticket ou application mais ignorée | |
| 4 | Véhicule vendu | |
| 5 | Véhicule volé ou usurpation de plaque | |
| 6 | Carte mobilité inclusion ou handicap | |
| 7 | Abonnement résident | |
| 8 | Signalisation insuffisante | |
| 9 | Horodateur ou application en panne | |
| 10 | Notification à une mauvaise adresse | |
| 11 | Notification irrégulière d'un FPS majoré | |
| 12 | Incohérence de zone ou de tarif | |
| 13 | Erreur de calcul des délais | |

## Rappels produit (phase B)

- Le FPS n'est pas une amende ANTAI ni un contentieux contraventionnel.
- Étape 1 : RAPO (recours administratif préalable obligatoire) dans le mois de
  la notification. Étape 2 : recours CCSP dans le mois suivant le rejet ou un
  mois de silence.
- Encadré « À savoir avant de contester » affiché aux 5 étapes (`src/lib/fps-encadre.ts`).
- La lettre de RAPO ne sera générée qu'à partir d'une faille **validée** (aucune
  lettre inventée).