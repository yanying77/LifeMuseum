import type { Metadata } from 'next';
import { ExhibitionExperience } from '../src/museum/exhibition-experience';

export const metadata: Metadata = {
  title: 'LifeMuseum｜人生博物馆',
  description: '走进你自己的展览馆。',
};

export default function Page() {
  return <ExhibitionExperience />;
}
