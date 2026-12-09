import path from 'node:path';
import type { NextConfig } from 'next';

/**
 * En-têtes de sécurité de toutes les réponses du back-office : HTTPS imposé,
 * jamais affiché dans un cadre (un clic piégé sur une action d'administration),
 * pas de devinette de type, aucun référent vers l'extérieur.
 */
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'same-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=(), usb=(), payment=()',
  },
  {
    key: 'Content-Security-Policy',
    value: "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
  },
];

const nextConfig: NextConfig = {
  // Pas d'en-tête `X-Powered-By: Next.js`.
  poweredByHeader: false,
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
  // Chantier 43 (D17) : les succès deviennent un onglet de la rubrique
  // « Collection (mobile) ». Les anciennes adresses y mènent.
  async redirects() {
    return [
      { source: '/succes', destination: '/collection/succes', permanent: true },
      { source: '/succes/:path*', destination: '/collection/succes/:path*', permanent: true },
    ];
  },
  transpilePackages: ['@bento-pop/brand', '@bento-pop/ui'],
  // Le SDK d'Expo 6.1.0 relit son `package.json` à chaque envoi, par un
  // `createRequire` que webpack ne suit pas : empaqueté, il le cherche à un
  // chemin absent de l'image autonome, et tous les envois échouent. Hors du
  // paquet, il est copié tel quel avec son `package.json`. Mesuré le 23
  // septembre 2026 sur l'image Docker (chantier 17, lot 3) ; corrigé dans la
  // 7.0.0 du SDK, qui exige Node 22.
  serverExternalPackages: ['expo-server-sdk'],
  outputFileTracingRoot: path.join(process.cwd(), '../..'),
  output: 'standalone',
  reactStrictMode: true,
};

export default nextConfig;
