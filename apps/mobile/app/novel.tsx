import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  addNovelExcerpt,
  listNovelEntries,
  saveNovelEntry,
  setNovelEntryTrashed,
  type NovelEntry,
} from '@lifemuseum/application';
import { NOVEL_RELATION_LABELS, type NovelRelationState } from '@lifemuseum/domain';
import { hallPalette } from '../src/museum/hall-theme';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function NovelScreen() {
  const { status, museum, profile } = useMuseum();
  const [books, setBooks] = useState<readonly NovelEntry[]>([]);
  const [trashed, setTrashed] = useState<readonly NovelEntry[]>([]);
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [relation, setRelation] = useState<NovelRelationState>('read');
  const [review, setReview] = useState('');
  const [quoteBookId, setQuoteBookId] = useState<string | null>(null);
  const [quoteText, setQuoteText] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    const [active, removed] = await Promise.all([
      listNovelEntries(ports, museum.id),
      listNovelEntries(ports, museum.id, { trashed: true }),
    ]);
    setBooks(active);
    setTrashed(removed);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (status !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取藏书阁失败');
      setLoading(false);
    });
  }, [status, museum, refresh]);

  async function saveBook() {
    if (!museum || busy || !title.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveNovelEntry(ports, {
        museumId: museum.id,
        title,
        author: author.trim() || null,
        relationState: relation,
        review: review.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setAuthor('');
      setReview('');
      setNotice('已上架至深夜书房');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function submitQuote(bookId: string) {
    if (!museum || busy || !quoteText.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await addNovelExcerpt(ports, { museumId: museum.id, entryId: bookId, quote: quoteText });
      setQuoteText('');
      setQuoteBookId(null);
      setNotice('已夹入一条折角金句');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存摘录失败');
    } finally {
      setBusy(false);
    }
  }

  async function toggleTrash(entryId: string, toTrash: boolean) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setNovelEntryTrashed(ports, { museumId: museum.id, entryId, trashed: toTrash });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/" style={styles.back}>← 返回展馆</Link>
        <Text style={styles.kicker}>03 · NOVEL STUDY</Text>
        <Text style={styles.title}>深夜书房与藏书阁</Text>

        {status !== 'ready' || !museum ? (
          <Text style={styles.note}>请先在首页创建博物馆。</Text>
        ) : (
          <>
            <View style={styles.card}>
              <TextInput value={title} onChangeText={setTitle} placeholder="小说书名 *（如：三体、活着）" placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={author} onChangeText={setAuthor} placeholder="作者（选填）" placeholderTextColor={palette.color.muted} style={styles.input} />
              <View style={styles.row}>
                {(['read', 'reading', 'want_to_read'] as const).map((st) => (
                  <Pressable key={st} onPress={() => setRelation(st)} style={[styles.pill, relation === st ? styles.pillActive : null]}>
                    <Text style={styles.pillText}>{NOVEL_RELATION_LABELS[st]}</Text>
                  </Pressable>
                ))}
              </View>
              <TextInput value={review} onChangeText={setReview} placeholder="读后感或心境（选填）" placeholderTextColor={palette.color.muted} multiline style={styles.input} />
              <Pressable style={[styles.primary, (!title.trim() || busy) ? styles.disabled : null]} disabled={!title.trim() || busy} onPress={() => void saveBook()}>
                <Text style={styles.primaryText}>{busy ? '上架中…' : '+ 收录藏书'}</Text>
              </Pressable>
            </View>

            {notice ? <Text style={styles.ok}>{notice}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}

            {loading ? (
              <ActivityIndicator style={styles.spinner} color={palette.color.action} />
            ) : books.length === 0 ? (
              <Text style={styles.note}>胡桃木书架静候你的第一本藏书。</Text>
            ) : (
              books.map((book) => (
                <View key={book.id} style={styles.item}>
                  <Text style={styles.meta}>
                    {NOVEL_RELATION_LABELS[book.metadata.relationState]}
                    {book.metadata.author ? ` · ${book.metadata.author}` : ''}
                    {book.metadata.excerpts.length > 0 ? ` · ${book.metadata.excerpts.length} 句摘录` : ''}
                  </Text>
                  <Text style={styles.itemTitle}>《{book.title}》</Text>
                  {book.review ? <Text style={styles.body}>{book.review}</Text> : null}
                  {book.metadata.excerpts.slice(0, 2).map((ex) => (
                    <Text key={ex.id} style={styles.quote}>「{ex.quote}」</Text>
                  ))}
                  {quoteBookId === book.id ? (
                    <View style={styles.quoteBox}>
                      <TextInput value={quoteText} onChangeText={setQuoteText} placeholder="摘录一句原文…" placeholderTextColor={palette.color.muted} style={styles.input} />
                      <Pressable style={styles.primary} disabled={busy || !quoteText.trim()} onPress={() => void submitQuote(book.id)}>
                        <Text style={styles.primaryText}>夹入书页</Text>
                      </Pressable>
                    </View>
                  ) : null}
                  <View style={styles.actions}>
                    <Pressable onPress={() => setQuoteBookId(quoteBookId === book.id ? null : book.id)}>
                      <Text style={styles.link}>{quoteBookId === book.id ? '取消摘录' : '+ 摘录金句'}</Text>
                    </Pressable>
                    <Pressable onPress={() => void toggleTrash(book.id, true)} disabled={busy}>
                      <Text style={styles.danger}>移入垃圾箱</Text>
                    </Pressable>
                  </View>
                </View>
              ))
            )}

            {trashed.length > 0 ? (
              <View style={styles.trashBox}>
                <Text style={styles.meta}>书房垃圾箱 ({trashed.length})</Text>
                {trashed.map((b) => (
                  <View key={b.id} style={styles.trashRow}>
                    <Text style={styles.body}>《{b.title}》</Text>
                    <Pressable onPress={() => void toggleTrash(b.id, false)} disabled={busy}>
                      <Text style={styles.link}>恢复</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.color.canvas },
  container: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 48, gap: 14 },
  back: { color: palette.color.muted, fontSize: 13 },
  kicker: { color: palette.color.cinema, fontSize: 11, letterSpacing: 2.2 },
  title: { color: palette.color.text, fontSize: 28, fontWeight: '600' },
  note: { color: palette.color.muted, fontSize: 14 },
  spinner: { marginTop: 20, alignSelf: 'flex-start' },
  card: { padding: 16, borderWidth: 1, borderColor: palette.color.border, borderRadius: 8, backgroundColor: palette.color.surface, gap: 10 },
  row: { flexDirection: 'row', gap: 8 },
  pill: { flex: 1, minHeight: 36, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: palette.color.border, borderRadius: 99 },
  pillActive: { borderColor: palette.color.action, backgroundColor: palette.color.cinema },
  pillText: { color: palette.color.text, fontSize: 12 },
  input: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: palette.color.border, borderRadius: 4, color: palette.color.text, fontSize: 15 },
  primary: { minHeight: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.color.action },
  primaryText: { color: palette.color['action-text'], fontSize: 14, fontWeight: '600' },
  disabled: { opacity: 0.45 },
  ok: { color: palette.color.ok, fontSize: 13 },
  error: { color: palette.color.danger, fontSize: 13 },
  item: { padding: 14, borderWidth: 1, borderColor: palette.color.border, borderRadius: 8, gap: 6 },
  meta: { color: palette.color.muted, fontSize: 12 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '600' },
  body: { color: palette.color.muted, fontSize: 14, lineHeight: 21 },
  quote: { color: palette.color.action, fontSize: 13, lineHeight: 20, fontStyle: 'italic' },
  quoteBox: { gap: 8, marginTop: 6 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  link: { color: palette.color.action, fontSize: 13 },
  danger: { color: palette.color.danger, fontSize: 12 },
  trashBox: { marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderColor: palette.color.border, gap: 8 },
  trashRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
});
