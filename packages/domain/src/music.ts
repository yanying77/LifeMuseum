export type MusicKind = 'album' | 'song' | 'soundtrack' | 'live' | 'classical';

export const MUSIC_KINDS: readonly { readonly code: MusicKind; readonly label: string }[] = [
  { code: 'album', label: '专辑唱片' },
  { code: 'song', label: '人生单曲' },
  { code: 'soundtrack', label: '影视/游戏原声' },
  { code: 'live', label: '现场演出' },
  { code: 'classical', label: '古典器乐' },
];

export type MusicRelationState = 'want_to_listen' | 'on_repeat' | 'listened' | 'favorite';

export const MUSIC_RELATION_LABELS: Record<MusicRelationState, string> = {
  want_to_listen: '想听',
  on_repeat: '单曲循环',
  listened: '听过',
  favorite: '人生珍藏',
};

export type VinylStyle = 'midnight_gold' | 'crimson_jazz' | 'violet_synth' | 'emerald_folk' | 'cobalt_classic' | 'amber_soul';

export interface MusicRecordMetadata {
  readonly kind: 'music_entry';
  readonly catalogId: string | null;
  readonly artist: string;
  readonly albumName: string | null;
  readonly releaseYear: number | null;
  readonly musicKind: MusicKind;
  readonly genre: string | null;
  readonly relationState: MusicRelationState;
  readonly playlistName: string | null;
  readonly rating: number | null; // 1..10
  readonly liveVenue: string | null;
  readonly vinylStyle: VinylStyle;
  readonly moodTag: string | null;
}

export function normalizeMusicMetadata(
  raw?: Partial<MusicRecordMetadata> | Record<string, unknown> | null,
): MusicRecordMetadata {
  const rec = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const clean = (v: unknown, max: number): string | null => {
    if (typeof v !== 'string') return null;
    const t = v.trim();
    return t ? t.slice(0, max) : null;
  };
  const mk = rec.musicKind;
  const musicKind: MusicKind =
    mk === 'album' || mk === 'song' || mk === 'soundtrack' || mk === 'live' || mk === 'classical'
      ? mk
      : 'album';
  const rel = rec.relationState;
  const relationState: MusicRelationState =
    rel === 'want_to_listen' || rel === 'on_repeat' || rel === 'listened' || rel === 'favorite'
      ? rel
      : 'listened';
  const vs = rec.vinylStyle;
  const vinylStyle: VinylStyle =
    vs === 'midnight_gold' || vs === 'crimson_jazz' || vs === 'violet_synth' || vs === 'emerald_folk' || vs === 'cobalt_classic' || vs === 'amber_soul'
      ? vs
      : 'midnight_gold';
  const rawYear = typeof rec.releaseYear === 'number' && Number.isInteger(rec.releaseYear) && rec.releaseYear >= 1800 && rec.releaseYear <= 3000
    ? rec.releaseYear
    : null;
  const rawRating = typeof rec.rating === 'number' && Number.isInteger(rec.rating) && rec.rating >= 1 && rec.rating <= 10
    ? rec.rating
    : null;

  return {
    kind: 'music_entry',
    catalogId: clean(rec.catalogId, 120),
    artist: clean(rec.artist, 120) ?? '佚名音乐人',
    albumName: clean(rec.albumName, 160),
    releaseYear: rawYear,
    musicKind,
    genre: clean(rec.genre, 60),
    relationState,
    playlistName: clean(rec.playlistName, 80),
    rating: rawRating,
    liveVenue: clean(rec.liveVenue, 120),
    vinylStyle,
    moodTag: clean(rec.moodTag, 60),
  };
}
