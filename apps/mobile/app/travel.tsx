import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useColorScheme,
} from 'react-native';
import {
  buildTravelSnapshot,
  clearGeoRelation,
  persistGeoFixtures,
  setGeoRelation,
  type TravelSnapshot,
} from '@lifemuseum/application';
import {
  createDeferredWorldGlobeAdapter,
  createTencentRegionalMapAdapter,
} from '@lifemuseum/contracts';
import { nativeTokens } from '@lifemuseum/design-tokens/native';
import {
  GEO_RELATION_STATES,
  type GeoLevel,
  type GeoRelationState,
  type GeoUnit,
  type UserGeoRelation,
} from '@lifemuseum/domain';
import { GEO_FIXTURE } from '@lifemuseum/geo-fixture';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileTravelPorts } from '../src/museum/travel-ports';
import { MobileTravelJournal } from '../src/museum/travel-journal';

const RELATION_LABELS: Record<GeoRelationState, string> = {
  visited: '去过',
  lived: '居住过',
  planned_next: '下一站',
  want_to_go: '想去',
  not_interested: '不感兴趣',
};

const LEVEL_LABELS: Record<GeoLevel, string> = {
  world: '世界',
  country: '国家',
  province: '省级行政区',
  state: '州 / 邦',
  prefecture: '地级行政区',
  city: '城市',
  district: '区县',
  place: '具体地点',
};

type MobilePorts = ReturnType<typeof createMobileTravelPorts>;

export default function TravelScreen() {
  const palette = nativeTokens[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const { status: museumStatus, museum, profile } = useMuseum();
  const worldGlobe = useMemo(() => createDeferredWorldGlobeAdapter(), []);
  const regionalMap = useMemo(() => createTencentRegionalMapAdapter(), []);

  const [query, setQuery] = useState('');
  const [searchResults, setSearchResults] = useState<readonly GeoUnit[]>([]);
  const [snapshot, setSnapshot] = useState<TravelSnapshot>({ units: [], relations: [] });
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const searchToken = useRef(0);

  const ports = useCallback(async (): Promise<MobilePorts> => createMobileTravelPorts(await getMobileStore()), []);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const current = await ports();
    setSnapshot(await buildTravelSnapshot(current, museum.id));
  }, [museum, ports]);

  useEffect(() => {
    if (museumStatus !== 'ready' || !museum) return;
    let cancelled = false;
    void (async () => {
      const current = await ports();
      await persistGeoFixtures(current, GEO_FIXTURE);
      const next = await buildTravelSnapshot(current, museum.id);
      if (cancelled) return;
      setSnapshot(next);
      setSelectedId((previous) => previous ?? next.units.find((unit) => unit.coordinates)?.id ?? null);
    })().catch((cause: unknown) => {
      if (!cancelled) setError(cause instanceof Error ? cause.message : '读取地理目录失败');
    });
    return () => { cancelled = true; };
  }, [museumStatus, museum, ports]);

  useEffect(() => {
    if (museumStatus !== 'ready') return;
    const needle = query.trim();
    const token = ++searchToken.current;
    if (!needle) {
      setSearchResults(snapshot.units.filter((unit) => unit.coordinates).slice(0, 12));
      return;
    }
    const timer = setTimeout(() => {
      void (async () => {
        try {
          const found = await (await ports()).units.searchLocal(needle, 12);
          if (token === searchToken.current) setSearchResults(found);
        } catch (cause) {
          if (token === searchToken.current) {
            setSearchResults([]);
            setError(cause instanceof Error ? cause.message : '本地搜索失败');
          }
        }
      })();
    }, 250);
    return () => clearTimeout(timer);
  }, [query, snapshot.units, museumStatus, ports]);

  const selectedUnit = snapshot.units.find((unit) => unit.id === selectedId) ?? null;
  const selectedRelations = snapshot.relations.filter((relation) => relation.geoUnitId === selectedId);
  const unitById = useMemo(
    () => new Map(snapshot.units.map((unit) => [unit.id, unit])),
    [snapshot.units],
  );

  const handleSetRelation = useCallback(async (state: GeoRelationState) => {
    if (!museum || !selectedUnit) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await setGeoRelation(await ports(), {
        museumId: museum.id,
        geoUnitId: selectedUnit.id,
        state,
      });
      setMessage(`已记录“${selectedUnit.name} · ${RELATION_LABELS[state]}”。`);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '关系保存失败');
    } finally {
      setBusy(false);
    }
  }, [museum, selectedUnit, ports, refresh]);

  const handleClearRelation = useCallback(async (relation: UserGeoRelation) => {
    if (!museum) return;
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await clearGeoRelation(await ports(), { museumId: museum.id, relationId: relation.id });
      setMessage('这条地点关系已移除。');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '关系移除失败');
    } finally {
      setBusy(false);
    }
  }, [museum, ports, refresh]);

  return (
    <View style={[styles.screen, { backgroundColor: palette.color.canvas }]}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={[styles.wordmark, { color: palette.color.text }]}>LifeMuseum / 人生博物馆</Text>
        <View style={[styles.line, { backgroundColor: palette.color.border }]} />

        <Text style={[styles.kicker, { color: palette.color.action }]}>HALL 06 · TRAVEL SPIKE</Text>
        <Text accessibilityRole="header" style={[styles.heading, { color: palette.color.text }]}>
          旅游馆
        </Text>
        <Text style={[styles.copy, { color: palette.color.muted }]}>
          把去过的地方，变成可以回看的旅途。一次旅行、到访地点和记忆分别保存，照片只留在本机。
        </Text>

        <View style={[styles.adapterNote, { borderColor: palette.color.border, backgroundColor: palette.color.surface }]}>
          <Text style={[styles.adapterState, { color: palette.color.text }]}>全球 3D 地球 · 暂缓</Text>
          <Text style={[styles.note, { color: palette.color.muted }]}>{worldGlobe.reason}</Text>
        </View>
        <View style={[styles.adapterNote, { borderColor: palette.color.border, backgroundColor: palette.color.surface }]}>
          <Text style={[styles.adapterState, { color: palette.color.text }]}>区域地图 · 腾讯位置服务</Text>
          <Text style={[styles.note, { color: palette.color.muted }]}>
            {regionalMap.reason} 移动端地图 SDK 与真机权限验证延后；本页只做本地关系记录。
          </Text>
        </View>

        {museumStatus === 'loading' && (
          <View style={styles.stateBlock}>
            <ActivityIndicator style={styles.spinner} color={palette.color.action} />
            <Text style={[styles.note, { color: palette.color.muted }]}>正在打开本地加密数据库…</Text>
          </View>
        )}

        {museumStatus === 'error' && (
          <Text style={[styles.note, { color: palette.color.cinema }]}>{error ?? '本地数据库没能打开。'}</Text>
        )}

        {museumStatus === 'onboarding' && (
          <Text style={[styles.note, { color: palette.color.muted }]}>
            请先回到博物馆首页完成建馆，再来记录地点关系。
          </Text>
        )}

        {museumStatus === 'ready' && (
          <>
            {museum && <MobileTravelJournal museumId={museum.id} units={snapshot.units} timezoneId={profile?.timezoneId ?? 'Asia/Shanghai'} />}
            <Text style={[styles.sectionTitle, { color: palette.color.text }]}>选择地点</Text>
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="搜索北京、上海、杭州、香港、台北…"
              placeholderTextColor={palette.color.muted}
              maxLength={80}
              autoCorrect={false}
              accessibilityLabel="搜索本地地理目录"
              style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.surface, borderColor: palette.color.border }]}
            />
            <Text style={[styles.note, { color: palette.color.muted }]}>
              地理目录是人工整理的展示数据，不是测绘成果或权威边界数据。
            </Text>

            {searchResults.map((unit) => (
              <Pressable
                key={unit.id}
                accessibilityRole="button"
                accessibilityState={{ selected: unit.id === selectedId }}
                onPress={() => setSelectedId(unit.id)}
                style={[
                  styles.placeCard,
                  { backgroundColor: palette.color.surface, borderColor: unit.id === selectedId ? palette.color.action : palette.color.border },
                ]}
              >
                <Text style={[styles.cardKicker, { color: palette.color.muted }]}>{LEVEL_LABELS[unit.level]}</Text>
                <Text style={[styles.cardTitle, { color: palette.color.text }]}>{unit.name}</Text>
                <Text style={[styles.note, { color: palette.color.muted }]}>
                  {unit.coordinates ? `${unit.coordinates.lat}, ${unit.coordinates.lng}` : '无展示坐标'}
                </Text>
              </Pressable>
            ))}
            {searchResults.length === 0 && (
              <Text style={[styles.note, { color: palette.color.muted }]}>本地目录没有找到“{query.trim()}”。</Text>
            )}

            {selectedUnit && (
              <View style={[styles.detailBlock, { borderColor: palette.color.border }]}>
                <Text style={[styles.cardKicker, { color: palette.color.action }]}>
                  SELECTED GEO UNIT · {LEVEL_LABELS[selectedUnit.level]}
                </Text>
                <Text accessibilityRole="header" style={[styles.detailTitle, { color: palette.color.text }]}>
                  {selectedUnit.name}
                </Text>
                <View style={styles.chipRow}>
                  {GEO_RELATION_STATES.map((state) => {
                    const active = selectedRelations.some((relation) => relation.relationState === state);
                    return (
                      <Pressable
                        key={state}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active, disabled: busy }}
                        disabled={busy}
                        onPress={() => { void handleSetRelation(state); }}
                        style={[
                          styles.chip,
                          {
                            borderColor: active ? palette.color.action : palette.color.border,
                            backgroundColor: active ? palette.color.action : 'transparent',
                          },
                        ]}
                      >
                        <Text style={[styles.chipText, { color: active ? palette.color['action-text'] : palette.color.muted }]}>
                          {RELATION_LABELS[state]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={[styles.note, { color: palette.color.muted }]}>
                  同一地点可以同时“去过”和“居住过”。“下一站”在整座博物馆里只有一个。
                </Text>
              </View>
            )}

            <Text style={[styles.sectionTitle, { color: palette.color.text }]}>
              我的地点关系（{snapshot.relations.length}）
            </Text>
            {snapshot.relations.length === 0 && (
              <Text style={[styles.note, { color: palette.color.muted }]}>还没有地点关系。选择一个地方，点亮第一种关系即可。</Text>
            )}
            {snapshot.relations.map((relation) => (
              <View key={relation.id} style={[styles.relationRow, { borderColor: palette.color.border }]}>
                <Text style={[styles.relationText, { color: palette.color.text }]}>
                  {unitById.get(relation.geoUnitId)?.name ?? relation.geoUnitId} · {RELATION_LABELS[relation.relationState]}
                  {relation.visitCount > 0 ? ` · 到访 ${relation.visitCount} 次` : ''}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ disabled: busy }}
                  disabled={busy}
                  onPress={() => { void handleClearRelation(relation); }}
                >
                  <Text style={[styles.dangerText, { color: palette.color.cinema }]}>移除</Text>
                </Pressable>
              </View>
            ))}

            {message ? <Text style={[styles.successText, { color: palette.color.action }]}>{message}</Text> : null}
            {error ? <Text style={[styles.note, { color: palette.color.cinema }]}>{error}</Text> : null}
          </>
        )}

        <Link href="/" style={[styles.backLink, { color: palette.color.action }]}>
          ← 回到人生博物馆
        </Link>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  container: {
    flexGrow: 1,
    paddingHorizontal: nativeTokens.light.space.page,
    paddingTop: nativeTokens.light.space.page * 2,
    paddingBottom: nativeTokens.light.space.page * 5,
  },
  wordmark: { fontSize: nativeTokens.light.type.body, fontWeight: '600' },
  line: { height: 1, marginTop: nativeTokens.light.space.gap, marginBottom: nativeTokens.light.space.page },
  kicker: { fontSize: nativeTokens.light.type.kicker, letterSpacing: 2, fontWeight: '600' },
  heading: {
    fontSize: nativeTokens.light.type.display,
    lineHeight: nativeTokens.light.type.display * 1.32,
    letterSpacing: -1.6,
    marginTop: nativeTokens.light.space.card,
    fontWeight: '500',
  },
  copy: { fontSize: nativeTokens.light.type.body, lineHeight: nativeTokens.light.type.body * 1.8, marginTop: nativeTokens.light.space.gap },
  adapterNote: { marginTop: nativeTokens.light.space.gap, padding: nativeTokens.light.space.card, borderWidth: 1, borderRadius: nativeTokens.light.radius.surface },
  adapterState: { fontSize: nativeTokens.light.type.small, fontWeight: '600' },
  note: { fontSize: nativeTokens.light.type.note, lineHeight: nativeTokens.light.type.note * 1.8, marginTop: nativeTokens.light.space.gap / 2 },
  stateBlock: { paddingTop: nativeTokens.light.space.page },
  spinner: { marginTop: nativeTokens.light.space.page, alignSelf: 'flex-start' },
  sectionTitle: { fontSize: nativeTokens.light.type.card * 0.72, fontWeight: '500', marginTop: nativeTokens.light.space.page * 2, marginBottom: nativeTokens.light.space.gap / 2 },
  input: {
    minHeight: 52,
    paddingHorizontal: nativeTokens.light.space.gap,
    borderRadius: 14,
    borderWidth: 1,
    fontSize: nativeTokens.light.type.body,
  },
  placeCard: { marginTop: nativeTokens.light.space.gap / 2, padding: nativeTokens.light.space.card, borderWidth: 1, borderRadius: nativeTokens.light.radius.surface },
  cardKicker: { fontSize: nativeTokens.light.type.note, letterSpacing: 1.4 },
  cardTitle: { fontSize: nativeTokens.light.type.card * 0.82, fontWeight: '500', marginTop: 4 },
  detailBlock: { marginTop: nativeTokens.light.space.page, paddingTop: nativeTokens.light.space.page, borderTopWidth: 1 },
  detailTitle: { fontSize: nativeTokens.light.type.card * 1.05, fontWeight: '500', marginTop: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: nativeTokens.light.space.card },
  chip: { minHeight: 44, paddingHorizontal: 16, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  chipText: { fontSize: nativeTokens.light.type.small },
  relationRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 52, paddingVertical: 8, borderBottomWidth: 1 },
  relationText: { flex: 1, fontSize: nativeTokens.light.type.small, lineHeight: nativeTokens.light.type.small * 1.5 },
  dangerText: { fontSize: nativeTokens.light.type.small, minHeight: 44, textAlignVertical: 'center' },
  successText: { fontSize: nativeTokens.light.type.note, marginTop: nativeTokens.light.space.page },
  backLink: { fontSize: nativeTokens.light.type.small, minHeight: 44, marginTop: nativeTokens.light.space.page, textAlignVertical: 'center' },
});
