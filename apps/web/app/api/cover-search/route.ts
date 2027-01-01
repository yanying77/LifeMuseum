import dns from 'node:dns';
import { NextResponse, type NextRequest } from 'next/server';

dns.setDefaultResultOrder('ipv4first');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

export interface CoverCandidate {
  readonly title: string;
  readonly subtitle: string;
  readonly imageUrl: string;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get('q') ?? '').trim();
  const kind = searchParams.get('kind') ?? 'movie';

  if (!q) {
    return NextResponse.json({ results: [] });
  }

  const results: CoverCandidate[] = [];

  try {
    if (kind === 'music') {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=HK&entity=album&limit=6`,
        { signal: AbortSignal.timeout(4500) },
      );
      if (res.ok) {
        const data = (await res.json()) as {
          results?: Array<{ collectionName?: string; artistName?: string; artworkUrl100?: string }>;
        };
        for (const item of data.results ?? []) {
          if (!item.artworkUrl100) continue;
          results.push({
            title: item.collectionName ?? q,
            subtitle: item.artistName ?? '',
            imageUrl: item.artworkUrl100.replace('100x100bb', '600x600bb'),
          });
        }
      }
    }

    if (results.length < 4) {
      const suffix =
        kind === 'music'
          ? '专辑封面'
          : kind === 'book'
            ? '小说图书封面'
            : kind === 'game'
              ? '游戏官方封面'
              : kind === 'hobby'
                ? '摄影'
                : '官方竖版海报';
      const soRes = await fetch(
        `https://image.so.com/j?q=${encodeURIComponent(`${q} ${suffix}`)}&src=srp&sn=0&pn=8`,
        {
          headers: { 'User-Agent': UA, Referer: 'https://image.so.com/' },
          signal: AbortSignal.timeout(4500),
        },
      );
      if (soRes.ok) {
        const soData = (await soRes.json()) as {
          list?: Array<{ title?: string; thumb?: string; _thumb?: string }>;
        };
        for (const item of (soData.list ?? []).slice(0, 6)) {
          const thumb = item.thumb || item._thumb;
          if (!thumb) continue;
          results.push({
            title: (item.title ?? q).replace(/<[^>]+>/g, '').slice(0, 36),
            subtitle: '高清海报图源',
            imageUrl: thumb,
          });
        }
      }
    }
  } catch {
    // Return any partial candidates gathered before timeout
  }

  return NextResponse.json({ results: results.slice(0, 6) });
}
