/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");

/**
 * Remise à zéro de l'état E2E avant la suite : assure l'existence des comptes
 * juriste/admin avec leur passwordHash, et réinitialise les failles SUSPENSION
 * à PROPOSEE (hors pack 3F/48SI injecté ACTIVE).
 * Fichier en .cjs : le client Prisma 7 généré est ESM-only (import.meta), ce
 * que le chargeur CJS de Playwright ne peut pas importer.
 */
// Supabase pour les E2E (prod) — le .env local pointe sur localhost vide
process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
module.exports = async function globalSetup() {
  const envPath = path.join(process.cwd(), ".env");
  const raw = fs.existsSync(envPath) ? fs.readFileSync(envPath, "utf8") : "";
  const get = (key) => {
    const m = raw.match(new RegExp(`^${key}=(.*)$`, "m"));
    if (!m) return process.env[key];
    return m[1].trim().replace(/^"|"$/g, "");
  };

  let url = get("DATABASE_URL");
  // En CI, on utilise la base Postgres fournie par le workflow (localhost inclus).
  // En local uniquement, on retombe sur la base de dev johndoe/mydb si l'URL
  // pointe sur un localhost vide.
  if (!url || url.includes("johndoe") || (!process.env.CI && url.includes("localhost"))) {
    url =
      "postgresql://johndoe:gTLwM3AhRdZmQk7nSiUpJE2q@localhost:5432/mydb?schema=public";
  }
  if (!url) {
    throw new Error("DATABASE_URL introuvable pour le globalSetup E2E.");
  }

  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    // Garde-fou « mot de passe obligatoire » (création après le magic-link) :
    // les comptes E2E juriste/admin reçoivent un hash par défaut pour que les
    // specs qui se connectent par magic-link ne soient pas redirigées vers la
    // page de création de mot de passe. (merci de le maintenir identique au seed)
    const e2ePwd =
      "scrypt$32768$8$1$f05734780417c278f0efd0dddd8cbcbd$2a6d4e183029e4b0cc51f69aa1810bb55ad06874af2055cbf1730f6e612a45bf9c1800d930a8a128d0edca11a2b26cf8ade73b4752390ceb7b88a0871c2f8212";

    // Comptes juriste/admin (créés par seed, remis à zéro ici pour robustesse)
    await client.query(
      `INSERT INTO "User" (id, email, name, role, credits, "emailVerified", "passwordHash", "updatedAt")
       VALUES (gen_random_uuid(), $1, $2, $3, $4, now(), $5, now())
       ON CONFLICT (email) DO UPDATE SET
         "passwordHash" = EXCLUDED."passwordHash",
         credits = EXCLUDED.credits`,
      ["e2e-juriste@test.local", "Juriste E2E", "JURISTE", 0, e2ePwd],
    );
    await client.query(
      `INSERT INTO "User" (id, email, name, role, credits, "emailVerified", "passwordHash", "updatedAt")
       VALUES (gen_random_uuid(), $1, $2, $3, $4, now(), $5, now())
       ON CONFLICT (email) DO UPDATE SET
         "passwordHash" = EXCLUDED."passwordHash",
         credits = EXCLUDED.credits`,
      ["e2e-admin@test.local", "Admin E2E", "ADMIN", 0, e2ePwd],
    );

    // Client principal E2E : recharge ses crédits à 50 avant chaque suite
    // (chaque run d'analyse en consomme un). Sans ce rechargement, le client
    // retombe à 0 crédit après quelques runs et les specs d'analyse échouent
    // (le dossier passe en EN_ATTENTE_PAIEMENT au lieu d'EN_ATTENTE_VALIDATION).
    await client.query(
      `INSERT INTO "User" (id, email, name, role, credits, "emailVerified", "passwordHash", "updatedAt")
       VALUES (gen_random_uuid(), $1, $2, $3, $4, now(), $5, now())
       ON CONFLICT (email) DO UPDATE SET
         "passwordHash" = EXCLUDED."passwordHash",
         credits = EXCLUDED.credits`,
      ["e2e-client@test.local", "Client E2E", "CLIENT", 50, e2ePwd],
    );

    // Compte dédié au suivi de décision (e2e/suivi-decision.spec.ts) : créé
    // (sur les bases fraîches) puis rechargé — isolé pour que sa signature de
    // profil (Cas A) n'interfère pas avec les autres specs.
    const sigPath = path.join(
      process.cwd(),
      "public",
      "uploads",
      "sigs",
      "e2e-suivi-signature.png",
    );
    fs.mkdirSync(path.dirname(sigPath), { recursive: true });
    // Fichier PNG minimal valide (1×1) : suffisant pour que la lettre soit
    // « signée » via la signature du profil sans repasser par le canvas.
    fs.writeFileSync(
      sigPath,
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
        "base64",
      ),
    );
    await client.query(
      `INSERT INTO "User" (id, email, name, role, credits, "emailVerified", "passwordHash", "signatureUrl", "updatedAt")
       VALUES (gen_random_uuid(), $1, 'Client Suivi E2E', 'CLIENT', $2, now(), $3, $4, now())
       ON CONFLICT (email) DO UPDATE SET
         "passwordHash" = EXCLUDED."passwordHash",
         "signatureUrl" = EXCLUDED."signatureUrl",
         credits = EXCLUDED.credits`,
      ["e2e-client-suivi@test.local", 50, e2ePwd, "/uploads/sigs/e2e-suivi-signature.png"],
    );

    // Le test suspension.spec.ts vérifie le garde-fou « aucune faille
    // SUSPENSION validée → examen par un juriste ».
    //
    // On réinitialise les failles SUSPENSION en PROPOSEE, sans liste d'ids en
    // dur pour le reste du catalogue : le catalogue en compte 10 et continuera
    // d'en gagner (auto-alimentation veille). Une seule faille suspension active
    // (sans garde docType) faisait échouer suspension.spec.ts.
    //
    // Les 4 failles du Pack 3F/48SI injectées en ACTIVE par la synchronisation
    // (`FAILLES_PACK_ACTIVES`) sont EXCLUES de la remise à zéro : leur garde
    // docType les rend inoffensives sur un PV non classé, et pack-telerecours
    // a besoin qu'elles le restent. Les 2 autres failles pack (PROPOSEE)
    // sont bien remises à zéro.
    await client.query(
      'UPDATE "FailleJuridique" SET statut = $1 WHERE "typeInfraction" = $2 AND id <> ALL($3::text[])',
      [
        "PROPOSEE",
        "SUSPENSION",
        [
          "faille-3f-delai-retention",
          "faille-3f-defaut-motivation",
          "faille-48si-defaut-info",
          "faille-48si-plafond-8pts",
        ],
      ],
    );

    // Failles AMENDE exploitables (règle dégagée + règles de détection +
    // template rédigé) : le seed les laisse en PROPOSEE — c'est le comportement
    // de production (l'admin les valide via « Synchroniser et activer »). En
    // E2E, aucun admin ne valide, et le PV mock (OCR provider mock) ne
    // déclencherait alors aucune détection → aucune lettre, et tous les specs
    // d'analyse casseraient. On reproduit donc l'action admin : ces failles
    // sont activées à chaque run (état déterministe, indépendant de
    // l'historique de la base).
    //
    // On n'active que des failles réellement exploitables : sans règle de
    // détection le moteur ne peut pas les proposer, sans template elles ne
    // peuvent pas produire de lettre (garde-fou « lettre vide »).
    await client.query(
      `UPDATE "FailleJuridique"
           SET statut = 'ACTIVE'
         WHERE "typeInfraction" = 'AMENDE'
           AND statut = 'PROPOSEE'
           AND COALESCE(btrim("regle"), '') <> ''
           AND COALESCE(btrim("templateLettre"), '') <> ''
           AND "reglesDetection" IS NOT NULL
           AND jsonb_typeof("reglesDetection") = 'array'
           AND jsonb_array_length("reglesDetection") > 0`,
    );
  } finally {
    await client.end();
  }
};