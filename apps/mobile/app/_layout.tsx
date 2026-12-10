import { Stack } from 'expo-router';
import { MuseumProvider } from '../src/museum/museum-provider';

export default function RootLayout() {
  return (
    <MuseumProvider>
      <Stack screenOptions={{ headerShown: false }} />
    </MuseumProvider>
  );
}
