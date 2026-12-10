import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..', '..', '..');
const source = join(root, 'fixtures', 'catalog', 'movies.json');
const target = join(import.meta.dirname, '..', 'src', 'generated', 'movies.ts');

const movies = JSON.parse(readFileSync(source, 'utf8'));
const body = movies
  .map((movie) => `  ${JSON.stringify(movie)},`)
  .join('\n');
const output = [
  '// Generated from fixtures/catalog/movies.json. Verify equality in tests.',
  'export interface FixtureMovie {',
  '  readonly id: string;',
  '  readonly title: string;',
  '  readonly year: number | null;',
  '  readonly kind: import(\'@lifemuseum/domain\').WorkType;',
  '  readonly source: \'synthetic\';',
  '}',
  '',
  'export const FIXTURE_MOVIES: readonly FixtureMovie[] = [',
  body,
  '];',
  '',
].join('\n');

writeFileSync(target, output, 'utf8');
process.stdout.write(`Embedded ${movies.length} fixture movies -> ${target}\n`);
