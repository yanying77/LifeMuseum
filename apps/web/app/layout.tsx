import type { Metadata } from 'next';
import '@lifemuseum/design-tokens/web';
import './museum.css';
import './exhibition/exhibition.css';
import { MuseumProvider } from '../src/museum/museum-provider';

export const metadata: Metadata = {
  title: 'LifeMuseum｜人生博物馆',
  description: '为生活留下一个自己的展厅。',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <MuseumProvider>{children}</MuseumProvider>
      </body>
    </html>
  );
}
