import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  devIndicators: false,
  experimental: {
    cpus: 4,
  },
  // Optional isolated output preserves the existing build cache during local preview.
  distDir: process.env.LIFEMUSEUM_EXHIBITION_PREVIEW === '1'
    ? '.next-exhibition-preview'
    : process.env.LIFEMUSEUM_WEB_ISOLATED_BUILD === '1' ? '.next-travel-preview' : '.next',
  transpilePackages: [
    '@lifemuseum/application',
    '@lifemuseum/backup',
    '@lifemuseum/contracts',
    '@lifemuseum/design-tokens',
    '@lifemuseum/domain',
    '@lifemuseum/geo-fixture',
    '@lifemuseum/hall-registry',
    '@lifemuseum/local-store',
  ],
};

export default nextConfig;
