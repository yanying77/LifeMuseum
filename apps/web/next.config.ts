import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: ['@lifemuseum/domain', '@lifemuseum/contracts', '@lifemuseum/design-tokens'],
};

export default nextConfig;
