/**
 * Injection de données structurées JSON-LD (Schema.org) dans le <head>.
 * Rendu côté serveur : le script est sérialisé proprement, sans risque XSS
 * (les valeurs sont des constantes contrôlées, jamais du contenu utilisateur).
 */
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}