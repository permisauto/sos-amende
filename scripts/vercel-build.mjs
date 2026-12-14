/**
 * Commande de build Vercel (`vercel-build`).
 *
 * Vercel exécute ce script à chaque déploiement — Production *et* Preview —
 * et `DATABASE_URL` pointe dans les deux cas sur la base Supabase de prod.
 * Le garde-fou ci-dessous limite donc `prisma migrate deploy` au déploiement
 * Production : une branche de travail qui contient une migration ne peut plus
 * modifier le schéma de prod depuis une Preview (règle « Migrations &
 * Environnements » dans AGENTS.md).
 *
 * Les migrations utilisent `DIRECT_URL` (connexion directe Supabase, cf.
 * `prisma.config.ts`). Sur Supabase, l'hôte direct `:5432` est souvent
 * IPv6-only et **injoignable depuis Vercel** (erreur `P1001: Can't reach
 * database server`). Dans ce cas précis, on n'échoue plus le build :
 * le schéma est supposé déjà appliqué (migrations passées hors build via le
 * MCP Supabase), on log une alerte et on enchaîne `next build` — qui, lui,
 * utilise `DATABASE_URL` (pooler). Toute **autre** erreur de migration
 * (checksum, migration en échec, etc.) fait toujours échouer le build.
 *
 * Correctif durable : renseigner `DIRECT_URL` sur le **session pooler Supabase**
 * (`aws-0-<region>.pooler.supabase.com:5432`, IPv4) pour réactiver l'application
 * automatique des migrations.
 */
import { spawnSync } from "node:child_process";

const estProduction = process.env.VERCEL_ENV === "production";
console.log(
  `[vercel-build] VERCEL_ENV=${process.env.VERCEL_ENV || "(vide)"} — ` +
    (estProduction
      ? "prisma migrate deploy puis next build"
      : "hors Production : migration ignorée, next build seul"),
);

/** Codes/messages signalant une base injoignable (et non une vraie erreur de migration). */
const ERREUR_CONNEXION =
  /P1001|P1002|P1000|P1017|ECONNREFUSED|ETIMEDOUT|ENOTFOUND|Can't reach database server|Timed out/i;

/** Exécute une commande en capturant la sortie (pour décider selon l'erreur). */
function executerCapture(commande) {
  const r = spawnSync(commande, { encoding: "utf8", shell: true });
  if (r.stdout) process.stdout.write(r.stdout);
  if (r.stderr) process.stderr.write(r.stderr);
  return { status: r.status ?? 1, sortie: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}

if (estProduction) {
  const migrate = executerCapture("prisma migrate deploy");
  if (migrate.status !== 0) {
    if (ERREUR_CONNEXION.test(migrate.sortie)) {
      console.warn(
        "[vercel-build][ATTENTION] Base directe DIRECT_URL injoignable depuis le build — " +
          "`prisma migrate deploy` IGNORÉ. Schéma supposé déjà à jour. " +
          "Correctif : mettre DIRECT_URL sur le session pooler Supabase (IPv4).",
      );
    } else {
      // Toute autre erreur (checksum, migration en échec…) reste bloquante.
      process.exit(migrate.status);
    }
  }
}

const build = spawnSync("next build --webpack", { stdio: "inherit", shell: true });
process.exit(build.status ?? 1);
