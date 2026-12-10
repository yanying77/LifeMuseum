import type { ConfigContext, ExpoConfig } from 'expo/config';

export default function appConfig({ config }: ConfigContext): ExpoConfig {
  return {
    ...config,
    name: 'LifeMuseum Phase 0',
    slug: 'lifemuseum-phase0',
    scheme: 'lifemuseum',
    version: '0.0.1',
    orientation: 'portrait',
    userInterfaceStyle: 'automatic',
    ios: { ...config.ios, bundleIdentifier: 'com.lifemuseum.phase0' },
    android: { ...config.android, package: 'com.lifemuseum.phase0' },
    plugins: [
      'expo-router',
      'expo-dev-client',
      ['expo-sqlite', { useSQLCipher: true }],
      'expo-secure-store',
      'expo-image-picker',
      'expo-sharing',
    ],
  };
}
