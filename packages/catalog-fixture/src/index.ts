import type { CatalogPage, CatalogProvider, CatalogQuery, CatalogResult } from '@lifemuseum/contracts';
import type { WorkType } from '@lifemuseum/domain';
import { FIXTURE_MOVIES } from './generated/movies';

export const FIXTURE_PROVIDER_NAMESPACE = 'fixture';

function aborted(signal?: AbortSignal): void {
  if (!signal?.aborted) return;
  const error = new Error('Catalog search aborted');
  error.name = 'AbortError';
  throw error;
}

function wait(milliseconds: number, signal?: AbortSignal): Promise<void> {
  if (milliseconds <= 0) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, milliseconds);
    const onAbort = () => {
      clearTimeout(timer);
      const error = new Error('Catalog search aborted');
      error.name = 'AbortError';
      reject(error);
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * Synthetic catalog only. No real poster, title or metadata from any commercial
 * source. The delay/abort/error paths let the UI prove its cancellation and
 * failure states without a network.
 */
export class FixtureCatalogProvider implements CatalogProvider {
  constructor(
    private readonly movies: readonly {
      id: string;
      title: string;
      year: number | null;
      kind: WorkType;
      source: 'synthetic';
    }[] = FIXTURE_MOVIES,
    private readonly delayMs = 0,
  ) {}

  async search(input: CatalogQuery): Promise<CatalogPage> {
    aborted(input.signal);
    await wait(this.delayMs, input.signal);
    aborted(input.signal);

    const needle = input.query.trim().toLocaleLowerCase();
    if (needle === '模拟错误' || needle === 'simulate-error') {
      throw new Error('Fixture provider temporarily unavailable');
    }
    if (!needle) return { items: [], nextOffset: null };

    const matched = this.movies
      .filter((movie) =>
        movie.title.toLocaleLowerCase().includes(needle) ||
        movie.id.toLocaleLowerCase().includes(needle),
      )
      .slice()
      .sort((a, b) =>
        a.title.localeCompare(b.title, 'zh-CN') ||
        (b.year ?? 0) - (a.year ?? 0) ||
        a.id.localeCompare(b.id),
      );

    const offset = Math.max(0, input.offset ?? 0);
    const limit = Math.min(50, Math.max(1, input.limit ?? 12));
    const items: CatalogResult[] = matched.slice(offset, offset + limit).map((movie) => ({
      id: movie.id,
      title: movie.title,
      releaseYear: movie.year,
      workType: movie.kind,
      source: 'fixture',
      providerNamespace: FIXTURE_PROVIDER_NAMESPACE,
      providerExternalId: movie.id.slice(FIXTURE_PROVIDER_NAMESPACE.length + 1),
    }));
    const next = offset + items.length;
    return { items, nextOffset: next < matched.length ? next : null };
  }
}
