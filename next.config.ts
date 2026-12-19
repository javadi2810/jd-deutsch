import type { NextConfig } from 'next';

const envAllowedHosts = [
  ...(process.env.NG_ALLOWED_HOSTS?.split(',').map((h) => h.trim()) ?? []),
  (() => {
    try {
      return process.env.APP_URL ? new URL(process.env.APP_URL).hostname : '';
    } catch {
      return '';
    }
  })(),
].filter(Boolean);

const nextConfig: NextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  agentRules: false,
  allowedDevOrigins: Array.from(
    new Set(['**.run.app', '127.0.0.1', 'localhost', ...envAllowedHosts])
  ),
  experimental: {
    agentUpgrade: false,
  },
  images: {
    unoptimized: true,
  },
  serverExternalPackages: ['pg', 'firebase-admin'],
  async headers() {
    return [
      {
        source: '/manifest.json',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/manifest+json; charset=utf-8',
          },
          {
            key: 'Cache-Control',
            value: 'public, max-age=0, must-revalidate',
          },
        ],
      },
      {
        source: '/service-worker.js',
        headers: [
          {
            key: 'Content-Type',
            value: 'application/javascript; charset=utf-8',
          },
          {
            key: 'Service-Worker-Allowed',
            value: '/',
          },
          {
            key: 'Cache-Control',
            value: 'no-cache, no-store, must-revalidate',
          },
        ],
      },
    ];
  },
};

export default nextConfig;

