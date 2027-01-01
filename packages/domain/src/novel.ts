export type NovelCategory =
  | 'published'
  | 'web_novel'
  | 'scifi_fantasy'
  | 'mystery'
  | 'light_novel'
  | 'novella';

export const NOVEL_CATEGORIES: readonly { readonly code: NovelCategory; readonly label: string }[] = [
  { code: 'published', label: '出版文学' },
  { code: 'scifi_fantasy', label: '科幻奇幻' },
  { code: 'mystery', label: '悬疑推理' },
  { code: 'web_novel', label: '网络长篇' },
  { code: 'light_novel', label: '轻小说' },
  { code: 'novella', label: '中短篇集' },
];

export type NovelRelationState = 'want_to_read' | 'reading' | 'read' | 'paused' | 'dropped';

export const NOVEL_RELATION_LABELS: Record<NovelRelationState, string> = {
  want_to_read: '想读',
  reading: '在读',
  read: '读过',
  paused: '暂停',
  dropped: '搁置',
};

export type BookSpinePalette = 'burgundy' | 'forest' | 'navy' | 'ochre' | 'plum' | 'slate' | 'parchment';

export interface NovelExcerpt {
  readonly id: string;
  readonly quote: string;
  readonly pageOrChapter: string | null;
  readonly note: string | null;
  readonly createdAt: number;
}

export interface NovelRecordMetadata {
  readonly kind: 'novel_entry';
  readonly catalogId: string | null;
  readonly author: string | null;
  readonly category: NovelCategory;
  readonly relationState: NovelRelationState;
  readonly rating: number | null; // 1..10
  readonly readCount: number;
  readonly favorite: boolean;
  readonly spinePalette: BookSpinePalette;
  readonly readingScene: string | null;
  readonly excerpts: readonly NovelExcerpt[];
}

export function normalizeNovelMetadata(
  raw?: Partial<NovelRecordMetadata> | Record<string, unknown> | null,
): NovelRecordMetadata {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const clean = (v: unknown, max: number): string | null => {
    if (typeof v !== 'string') return null;
    const t = v.trim();
    return t ? t.slice(0, max) : null;
  };
  const cat = rec.category;
  const category: NovelCategory =
    cat === 'published' || cat === 'web_novel' || cat === 'scifi_fantasy' || cat === 'mystery' || cat === 'light_novel' || cat === 'novella'
      ? cat
      : 'published';
  const rel = rec.relationState;
  const relationState: NovelRelationState =
    rel === 'want_to_read' || rel === 'reading' || rel === 'read' || rel === 'paused' || rel === 'dropped'
      ? rel
      : 'read';
  const pal = rec.spinePalette;
  const spinePalette: BookSpinePalette =
    pal === 'burgundy' || pal === 'forest' || pal === 'navy' || pal === 'ochre' || pal === 'plum' || pal === 'slate' || pal === 'parchment'
      ? pal
      : 'burgundy';
  const rawRating = typeof rec.rating === 'number' && Number.isInteger(rec.rating) && rec.rating >= 1 && rec.rating <= 10
    ? rec.rating
    : null;
  const rawReadCount = typeof rec.readCount === 'number' && Number.isInteger(rec.readCount) && rec.readCount >= 0
    ? Math.min(rec.readCount, 99)
    : (relationState === 'read' ? 1 : 0);

  const rawExcerpts = Array.isArray(rec.excerpts) ? rec.excerpts : [];
  const excerpts: NovelExcerpt[] = [];
  for (const item of rawExcerpts) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Record<string, unknown>;
    const quote = clean(row.quote, 1000);
    const id = clean(row.id, 80);
    if (!quote || !id) continue;
    excerpts.push({
      id,
      quote,
      pageOrChapter: clean(row.pageOrChapter, 60),
      note: clean(row.note, 500),
      createdAt: typeof row.createdAt === 'number' && Number.isFinite(row.createdAt) ? row.createdAt : Date.now(),
    });
  }

  return {
    kind: 'novel_entry',
    catalogId: clean(rec.catalogId, 120),
    author: clean(rec.author, 100),
    category,
    relationState,
    rating: rawRating,
    readCount: rawReadCount,
    favorite: rec.favorite === true,
    spinePalette,
    readingScene: clean(rec.readingScene, 120),
    excerpts,
  };
}
