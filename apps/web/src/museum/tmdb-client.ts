import type { CatalogResult } from '@lifemuseum/contracts';
import type { WorkType } from '@lifemuseum/domain';

const KEY_STORAGE = 'lifemuseum:tmdb:key';
const REMOTE_POSTER_STORAGE = 'lifemuseum:cinema:remote-posters';

export interface TmdbSearchItem {
  readonly id: string;
  readonly tmdbId: number;
  readonly mediaType: 'movie' | 'tv';
  readonly title: string;
  readonly originalTitle: string;
  readonly workType: WorkType;
  readonly releaseYear: number | null;
  readonly overview: string;
  readonly posterUrl: string | null;
}

export function getSavedTmdbKey(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function saveTmdbKey(value: string): void {
  if (typeof window === 'undefined') return;
  try {
    const trimmed = value.trim();
    if (trimmed) window.localStorage.setItem(KEY_STORAGE, trimmed);
    else window.localStorage.removeItem(KEY_STORAGE);
  } catch {
    // Ignore storage quota errors in restricted browsing contexts.
  }
}

export function getSavedRemotePosterMap(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(REMOTE_POSTER_STORAGE);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function rememberRemotePoster(workId: string, posterUrl: string | null): void {
  if (typeof window === 'undefined' || !posterUrl) return;
  try {
    const map = getSavedRemotePosterMap();
    map[workId] = posterUrl;
    window.localStorage.setItem(REMOTE_POSTER_STORAGE, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors.
  }
}

export function tmdbItemToCatalogResult(item: TmdbSearchItem): CatalogResult {
  return {
    id: item.id,
    title: item.title,
    releaseYear: item.releaseYear,
    workType: item.workType,
    source: 'licensed_provider',
    providerNamespace: 'tmdb',
    providerExternalId: `${item.mediaType}:${item.tmdbId}`,
  };
}

/**
 * Optional live search against TMDB when the user explicitly supplies their own
 * API key or v4 Read Access Token in local browser settings. No key is ever bundled.
 */
export async function searchTmdbWorks(
  query: string,
  credential: string,
  signal?: AbortSignal,
): Promise<readonly TmdbSearchItem[]> {
  const needle = query.trim();
  const token = credential.trim();
  if (!needle || !token) return [];

  const isBearer = token.length > 48 || token.includes('.');
  const params = new URLSearchParams({
    query: needle,
    language: 'zh-CN',
    include_adult: 'false',
  });
  if (!isBearer) params.set('api_key', token);

  const response = await fetch(`https://api.themoviedb.org/3/search/multi?${params.toString()}`, {
    method: 'GET',
    headers: isBearer ? { Authorization: `Bearer ${token}`, Accept: 'application/json' } : { Accept: 'application/json' },
    signal,
  });

  if (!response.ok) {
    if (response.status === 401) throw new Error('TMDB 密钥无效或已过期，请检查设置。');
    throw new Error(`联网片库请求失败（HTTP ${response.status}）`);
  }

  const payload = (await response.json()) as {
    results?: readonly {
      id: number;
      media_type?: string;
      title?: string;
      name?: string;
      original_title?: string;
      original_name?: string;
      release_date?: string;
      first_air_date?: string;
      overview?: string;
      poster_path?: string | null;
      genre_ids?: readonly number[];
    }[];
  };

  const results: TmdbSearchItem[] = [];
  for (const row of payload.results ?? []) {
    if (row.media_type !== 'movie' && row.media_type !== 'tv') continue;
    const title = (row.title ?? row.name ?? '').trim();
    if (!title) continue;
    const dateStr = row.release_date ?? row.first_air_date ?? '';
    const year = /^\d{4}/.test(dateStr) ? Number(dateStr.slice(0, 4)) : null;
    const genres = row.genre_ids ?? [];
    let workType: WorkType = row.media_type === 'tv' ? 'series' : 'movie';
    if (genres.includes(16)) workType = 'anime';
    else if (genres.includes(99)) workType = 'documentary';
    results.push({
      id: `tmdb:${row.media_type}:${row.id}`,
      tmdbId: row.id,
      mediaType: row.media_type,
      title,
      originalTitle: (row.original_title ?? row.original_name ?? title).trim(),
      workType,
      releaseYear: year,
      overview: (row.overview ?? '').trim(),
      posterUrl: row.poster_path ? `https://image.tmdb.org/t/p/w500${row.poster_path}` : null,
    });
  }
  return results;
}
