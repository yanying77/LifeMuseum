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
  fulfillWishEntry,
  listProjectedWishes,
  saveWishEntry,
  setWishEntryTrashed,
  type ProjectedWishItem,
} from '@lifemuseum/application';
import {
  WISH_DIMENSION_LABELS,
  WISH_STATUS_LABELS,
  type WishDimension,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts, createMobileWishProjectionPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MobileWishesScreen() {
  const { museum, profile } = useMuseum();
  const [items, setItems] = useState<readonly ProjectedWishItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [title, setTitle] = useState('');
  const [dimension, setDimension] = useState<WishDimension>('experience');
  const [why, setWhy] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const handle = await getMobileStore();
    const list = await listProjectedWishes(createMobileWishProjectionPorts(handle), museum.id);
    setItems(list);
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (!museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取星愿失败');
      setLoading(false);
    });
  }, [museum, refresh]);

  async function handleSave() {
    if (!museum || !title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveWishEntry(ports, {
        museumId: museum.id,
        title: title.trim(),
        dimension,
        priority: 'north_star',
        whyItMatters: why.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setTitle('');
      setWhy('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '创建星愿失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleFulfill(item: ProjectedWishItem) {
    if (!museum || !item.nativeEntryId || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await fulfillWishEntry(ports, {
        museumId: museum.id,
        entryId: item.nativeEntryId,
        fulfilled: item.status !== 'fulfilled',
      });
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  async function handleTrash(id: string) {
    if (!museum || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setWishEntryTrashed(ports, { museumId: museum.id, entryId: id, trashed: true });
      await refresh();
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/" style={styles.back}>← 返回展厅</Link>
        <Text style={styles.kicker}>22 · 星愿灯塔馆</Text>
        <Text style={styles.title}>跨馆愿望与人生清单</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>许下一枚新星愿</Text>
          <View style={styles.pills}>
            {(['experience', 'possess', 'travel', 'skill'] as const).map((dim) => (
              <Pressable
                key={dim}
                style={[styles.pill, dimension === dim ? styles.pillActive : null]}
                onPress={() => setDimension(dim)}
              >
                <Text style={styles.pillText}>{WISH_DIMENSION_LABELS[dim]}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={title}
            onChangeText={setTitle}
            placeholder="还没发生、但你想让它发生的事…"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={why}
            onChangeText={setWhy}
            placeholder="为什么这件事对你重要？（可选）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <Pressable
            disabled={saving || !title.trim()}
            onPress={() => { void handleSave(); }}
            style={[styles.primary, (saving || !title.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.primaryText}>{saving ? '挂上灯塔…' : '+ 挂上星愿灯塔'}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading ? (
          <ActivityIndicator color={palette.color.action} style={{ marginTop: 24 }} />
        ) : items.length === 0 ? (
          <Text style={styles.empty}>目前还没有星愿。在任意展厅标记想去/想看/想玩也会自动投影于此。</Text>
        ) : (
          items.map((item) => (
            <View key={item.id} style={[styles.item, item.status === 'fulfilled' ? styles.itemFulfilled : null]}>
              <Text style={styles.itemKicker}>
                {item.sourceBadge} · {WISH_STATUS_LABELS[item.status]}
              </Text>
              <Text style={styles.itemTitle}>{item.title}</Text>
              {item.subtitle ? <Text style={styles.itemSub}>{item.subtitle}</Text> : null}
              {item.sourceKind === 'native' && item.nativeEntryId ? (
                <View style={styles.rowActions}>
                  <Pressable onPress={() => { void handleFulfill(item); }}>
                    <Text style={styles.actionLink}>
                      {item.status === 'fulfilled' ? '重燃愿望' : '✦ 点亮实现'}
                    </Text>
                  </Pressable>
                  <Pressable onPress={() => { void handleTrash(item.nativeEntryId!); }}>
                    <Text style={styles.trashText}>移入回收站</Text>
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.itemSub}>来自原展厅实时投影（零重复存储）</Text>
              )}
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.color.canvas },
  container: { paddingHorizontal: 20, paddingTop: 52, paddingBottom: 48, gap: 14 },
  back: { color: palette.color.action, fontSize: 13 },
  kicker: { color: palette.color.cinema, fontSize: 11, letterSpacing: 2 },
  title: { color: palette.color.text, fontSize: 28, fontWeight: '500' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: palette.color.border },
  pillActive: { borderColor: palette.color.action, backgroundColor: palette.color.surface },
  pillText: { color: palette.color.text, fontSize: 12 },
  card: { padding: 16, borderRadius: 6, borderWidth: 1, borderColor: palette.color.border, backgroundColor: palette.color.surface, gap: 10 },
  sectionTitle: { color: palette.color.text, fontSize: 16, fontWeight: '500' },
  input: { minHeight: 44, paddingHorizontal: 12, borderRadius: 4, borderWidth: 1, borderColor: palette.color.border, color: palette.color.text, fontSize: 15 },
  primary: { minHeight: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.color.action },
  primaryText: { color: palette.color['action-text'], fontWeight: '600' },
  disabled: { opacity: 0.5 },
  error: { color: palette.color.danger, fontSize: 13 },
  empty: { color: palette.color.muted, fontSize: 14, marginTop: 12 },
  item: { padding: 16, borderRadius: 6, borderWidth: 1, borderColor: palette.color.border, backgroundColor: palette.color.surface, gap: 6 },
  itemFulfilled: { borderColor: palette.color.action },
  itemKicker: { color: palette.color.cinema, fontSize: 11 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '500' },
  itemSub: { color: palette.color.muted, fontSize: 12 },
  rowActions: { flexDirection: 'row', gap: 16, marginTop: 4 },
  actionLink: { color: palette.color.action, fontSize: 13, fontWeight: '600' },
  trashText: { color: palette.color.muted, fontSize: 12 },
});
