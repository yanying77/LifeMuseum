import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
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
