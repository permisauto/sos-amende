-- AlterTable
ALTER TABLE "FailleJuridique" ADD COLUMN "force" TEXT;

-- Pré-qualification initiale de la force (le juriste ajuste ensuite dans le
-- dashboard). Inférence approximative par signaux texte : seed (base limpide)
-- = FORTE, « à confirmer » = FAIBLE, « fait à établir » = MOYENNE, défaut =
-- MOYENNE.
UPDATE "FailleJuridique"
SET "force" = 'FORTE'
WHERE "id" IN (
  'faille-prescription-1-an',
  'faille-mentions-obligatoires',
  'faille-erreur-plaque',
  'faille-certificat-etalonnage'
);

UPDATE "FailleJuridique"
SET "force" = 'FAIBLE'
WHERE "force" IS NULL AND ("regle" ILIKE '%à confirmer%' OR "source" ILIKE '%à confirmer%');

UPDATE "FailleJuridique"
SET "force" = 'MOYENNE'
WHERE "force" IS NULL AND "regle" ILIKE '%fait à établir%';

UPDATE "FailleJuridique"
SET "force" = 'MOYENNE'
WHERE "force" IS NULL;