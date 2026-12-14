-- Additive : progression spécifique FPS (phase B), indépendante de `statut`.
-- Un dossier FPS reste `type = AMENDE` avec `voieProcedure = "FPS"`.
ALTER TABLE "Dossier" ADD COLUMN "statutFps" TEXT;