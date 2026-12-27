/** @type {import('next').NextConfig} */
const nextConfig = {
  typescript: { ignoreBuildErrors: true },

  // 1. Exclut Prisma et l'adaptateur DB de la compilation client
  serverExternalPackages: [
    '@prisma/client',
    '@prisma/adapter-pg',
    'pg',
    'pg-native',
    'ioredis',
    'pdf2json',
    '@/prisma/generated-client'
  ],

  // 2. Output standalone uniquement pour Docker (le Dockerfile pose
  //    NEXT_OUTPUT=standalone). `next start` local/E2E refuse ce mode.
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,

  // 3. Fallbacks de secours si Webpack est appelé en parallèle
  webpack: (
    config: { resolve: { fallback?: Record<string, unknown>; alias: Record<string, unknown> } },
    { isServer }: { isServer?: boolean },
  ) => {
    if (!isServer) {
      config.resolve.fallback = {
        fs: false, dns: false, net: false, tls: false, child_process: false, util: false,
      };
      config.resolve.alias['util/types'] = false;
      config.resolve.alias['@/prisma/generated-client'] = false;
    }
    return config;
  },

  // 4. Redirection www → domaine apex (une seule version canonique du site).
  //    http → https est géré automatiquement par Vercel.
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [{ type: 'host', value: 'www.recours-permis-pv.com' }],
        destination: 'https://recours-permis-pv.com/:path*',
        permanent: true,
      },
    ];
  },
};

module.exports = nextConfig;