type ExpoPlugin = string | [string, Record<string, unknown>];

export function validateNativeConfig(config: { plugins?: ExpoPlugin[] }): string[] {
  const plugins = config.plugins ?? [];
  const sqlite = plugins.find((entry) => (typeof entry === 'string' ? entry : entry[0]) === 'expo-sqlite');
  const client = plugins.some((entry) => (typeof entry === 'string' ? entry : entry[0]) === 'expo-dev-client');
  const errors: string[] = [];
  if (typeof sqlite === 'string' || !sqlite || sqlite[1].useSQLCipher !== true) {
    errors.push('SQLCipher must be enabled in the expo-sqlite config plugin');
  }
  if (!client) errors.push('Development Build requires expo-dev-client');
  return errors;
}
