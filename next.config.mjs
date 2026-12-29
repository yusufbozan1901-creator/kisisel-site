const CONTENT_FOLDERS = ['./yazilar/**/*', './videolar/**/*', './raf/**/*', './akis/**/*'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The panel sends resized images; Vercel accepts at most 4.5 MB per request
  experimental: {
    serverActions: { bodySizeLimit: '4mb' },
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'i.ytimg.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // These pages are made per visitor, and look into the content folders: the menu for videos and posts, notes for what they quote
  outputFileTracingIncludes: {
    '/arkadas{,/**}': CONTENT_FOLDERS,
    '/panel/ben': CONTENT_FOLDERS,
  },
  // Pages that moved; browsers keep the #anchor of old links
  redirects: async () => [
    { source: '/akis', destination: '/', permanent: true },
    { source: '/arkadas/fotograflar', destination: '/fotograflar', permanent: true },
    { source: '/about', destination: '/profil', permanent: true },
  ],
  headers: async () => [
    {
      source: '/(.*)',
      headers: [
        {
          key: 'X-DNS-Prefetch-Control',
          value: 'on',
        },
        {
          key: 'Strict-Transport-Security',
          value: 'max-age=63072000; includeSubDomains; preload',
        },
        {
          key: 'X-Frame-Options',
          value: 'SAMEORIGIN',
        },
        {
          key: 'X-Content-Type-Options',
          value: 'nosniff',
        },
        {
          key: 'Referrer-Policy',
          value: 'strict-origin-when-cross-origin',
        },
      ],
    },
  ],
};

export default nextConfig;
