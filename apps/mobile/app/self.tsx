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
  addSelfEraMilestone,
  getSelfIdentity,
  listCinemaTimeline,
  listEventEntries,
  listFoodEntries,
  listGameEntries,
  listLifeEntries,
  listLifeLightBoard,
  listMusicEntries,
  listNovelEntries,
  listObjectEntries,
  listPetEntries,
  listProjectedExperiences,
  listProjectedWishes,
  listSocialEntries,
  listStudioWorks,
  listTravelTimeline,
  listWorkEntries,
  removeSelfEraMilestone,
  saveSelfIdentity,
  type SelfIdentityRecord,
} from '@lifemuseum/application';
import { MBTI_OPTIONS } from '@lifemuseum/domain';
import { hallPalette } from '../src/museum/hall-theme';
import { useMuseum } from '../src/museum/museum-provider';
import { getMobileStore } from '../src/museum/store-singleton';
import {
  createMobileExperienceProjectionPorts,
  createMobileHallsPorts,
  createMobileWishProjectionPorts,
} from '../src/museum/halls-ports';
import { createMobileCinemaPorts } from '../src/museum/cinema-ports';
import { createMobileTravelPorts } from '../src/museum/travel-ports';
import { createMobileLifeLightPorts } from '../src/museum/lifelight-ports';

const palette = hallPalette;

interface MobileSummary {
  readonly cinema: number;
  readonly novel: number;
  readonly music: number;
  readonly gaming: number;
  readonly gameHours: number;
  readonly travel: number;
  readonly lifelight: number;
  readonly studio: number;
  readonly food: number;
  readonly objects: number;
  readonly work: number;
  readonly events: number;
  readonly pets: number;
  readonly social: number;
  readonly life: number;
  readonly experiences: number;
  readonly wishes: number;
}

export default function SelfScreen() {
  const { status, museum, profile } = useMuseum();
  const [identity, setIdentity] = useState<SelfIdentityRecord | null>(null);
  const [counts, setCounts] = useState<MobileSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [chapter, setChapter] = useState('');
  const [motto, setMotto] = useState('');
  const [mbti, setMbti] = useState('');
  const [city, setCity] = useState('');
  const [eraYear, setEraYear] = useState(String(new Date().getFullYear()));
  const [eraTitle, setEraTitle] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const handle = await getMobileStore();
    const ports = createMobileHallsPorts(handle);
    const [
      idRec,
      cinema,
      novel,
      music,
      gaming,
      travel,
      ll,
      studio,
      food,
      objects,
      work,
      events,
      pets,
      social,
      life,
      experiences,
      wishes,
    ] = await Promise.all([
      getSelfIdentity(ports, museum.id),
      listCinemaTimeline(createMobileCinemaPorts(handle), museum.id),
      listNovelEntries(ports, museum.id),
      listMusicEntries(ports, museum.id),
      listGameEntries(ports, museum.id),
      listTravelTimeline(createMobileTravelPorts(handle), museum.id),
      listLifeLightBoard(createMobileLifeLightPorts(handle), museum.id),
      listStudioWorks(ports, museum.id),
      listFoodEntries(ports, museum.id),
      listObjectEntries(ports, museum.id),
      listWorkEntries(ports, museum.id),
      listEventEntries(ports, museum.id),
      listPetEntries(ports, museum.id),
      listSocialEntries(ports, museum.id),
      listLifeEntries(ports, museum.id),
      listProjectedExperiences(createMobileExperienceProjectionPorts(handle), museum.id),
      listProjectedWishes(createMobileWishProjectionPorts(handle), museum.id),
    ]);
    setIdentity(idRec);
    setCounts({
      cinema: cinema.length,
      novel: novel.length,
      music: music.length,
      gaming: gaming.length,
      gameHours: Math.round(gaming.reduce((s, g) => s + (g.metadata.playtimeHours ?? 0), 0) * 10) / 10,
      travel: travel.length,
      lifelight: ll.filter((i) => i.light.level !== 'unlit').length,
      studio: studio.length,
      food: food.length,
      objects: objects.length,
      work: work.length,
      events: events.length,
      pets: pets.length,
      social: social.length,
      life: life.length,
      experiences: experiences.length,
      wishes: wishes.length,
    });
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (status !== 'ready' || !museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取馆长档案失败');
      setLoading(false);
    });
  }, [status, museum, refresh]);

  function openEdit() {
    const m = identity?.metadata;
    setChapter(m?.currentChapter ?? '');
    setMotto(m?.motto ?? '');
    setMbti(m?.mbti ?? '');
    setCity(m?.homeCity ?? '');
    setEditing(true);
  }

  async function submitProfile() {
    if (!museum || busy) return;
    setBusy(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await saveSelfIdentity(ports, {
        museumId: museum.id,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        currentChapter: chapter.trim() || null,
        motto: motto.trim() || null,
        mbti: mbti.trim() || null,
        homeCity: city.trim() || null,
      });
      setEditing(false);
      setNotice('已保存馆长身份铭牌');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function submitEra() {
    if (!museum || busy || !eraTitle.trim()) return;
    const yr = Number(eraYear);
    if (!Number.isInteger(yr) || yr < 1900 || yr > 2150) {
      setError('请填写有效年份');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await addSelfEraMilestone(ports, {
        museumId: museum.id,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        year: yr,
        title: eraTitle,
      });
      setEraTitle('');
      setNotice('已铭刻一条人生大事记');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '保存失败');
    } finally {
      setBusy(false);
    }
  }

  async function deleteEra(milestoneId: string) {
    if (!museum || busy) return;
    setBusy(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await removeSelfEraMilestone(ports, {
        museumId: museum.id,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
        milestoneId,
      });
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  const meta = identity?.metadata;

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Link href="/" style={styles.back}>← 返回展馆</Link>
        <Text style={styles.kicker}>01 · 我 · 人生全景主页</Text>
        <Text style={styles.title}>{museum?.name ?? '我的人生博物馆'}</Text>

        {status !== 'ready' || !museum ? (
          <Text style={styles.note}>请先在首页创建博物馆。</Text>
        ) : loading || !counts ? (
          <ActivityIndicator style={styles.spinner} color={palette.color.action} />
        ) : (
          <>
            <View style={styles.card}>
              <Text style={styles.chapter}>{meta?.currentChapter ?? '私人人生博物馆策展中'}</Text>
              <Text style={styles.body}>{meta?.motto ? `「${meta.motto}」` : '写下你的策展寄语、MBTI 与当下篇章。'}</Text>
              <View style={styles.chipRow}>
                {meta?.mbti ? <Text style={styles.chip}>{meta.mbti}</Text> : null}
                {meta?.homeCity ? <Text style={styles.chip}>{meta.homeCity}</Text> : null}
              </View>
              <Pressable style={styles.secondary} onPress={openEdit}>
                <Text style={styles.secondaryText}>编辑馆长铭牌</Text>
              </Pressable>
            </View>

            {editing ? (
              <View style={styles.card}>
                <Text style={styles.label}>当下篇章</Text>
                <TextInput value={chapter} onChangeText={setChapter} placeholder="2026 · 探索与创造" placeholderTextColor={palette.color.muted} style={styles.input} />
                <Text style={styles.label}>人生铭文</Text>
                <TextInput value={motto} onChangeText={setMotto} placeholder="收集光阴里所有值得回望的瞬间" placeholderTextColor={palette.color.muted} multiline style={styles.input} />
                <Text style={styles.label}>常驻城市</Text>
                <TextInput value={city} onChangeText={setCity} placeholder="上海 / 成都" placeholderTextColor={palette.color.muted} style={styles.input} />
                <Text style={styles.label}>MBTI（点选）</Text>
                <View style={styles.chipRow}>
                  {MBTI_OPTIONS.slice(0, 8).map((code) => (
                    <Pressable key={code} onPress={() => setMbti(mbti === code ? '' : code)} style={[styles.chipBtn, mbti === code ? styles.chipBtnActive : null]}>
                      <Text style={styles.chipBtnText}>{code}</Text>
                    </Pressable>
                  ))}
                </View>
                <Pressable style={styles.primary} disabled={busy} onPress={() => void submitProfile()}>
                  <Text style={styles.primaryText}>{busy ? '保存中…' : '保存馆长档案'}</Text>
                </Pressable>
              </View>
            ) : null}

            {notice ? <Text style={styles.ok}>{notice}</Text> : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Text style={styles.sectionTitle}>22 / 22 全馆真实馆藏全景</Text>
            <View style={styles.statGrid}>
              <StatTile label="02 影视" value={`${counts.cinema}`} href="/cinema" />
              <StatTile label="03 小说" value={`${counts.novel}`} href="/novel" />
              <StatTile label="04 音乐" value={`${counts.music}`} href="/music" />
              <StatTile label="05 游戏" value={`${counts.gaming} (${counts.gameHours}h)`} href="/gaming" />
              <StatTile label="06 旅游" value={`${counts.travel}`} href="/travel" />
              <StatTile label="07·08·15 星图" value={`${counts.lifelight}`} href="/lifelight" />
              <StatTile label="09·10 画廊" value={`${counts.studio}`} href="/studio" />
              <StatTile label="11 美食" value={`${counts.food}`} href="/food" />
              <StatTile label="12-14 器物" value={`${counts.objects}`} href="/objects" />
              <StatTile label="16 工作" value={`${counts.work}`} href="/work" />
              <StatTile label="17 现场" value={`${counts.events}`} href="/events" />
              <StatTile label="18 宠物" value={`${counts.pets}`} href="/pets" />
              <StatTile label="19 社交" value={`${counts.social}`} href="/social" />
              <StatTile label="20 生活" value={`${counts.life}`} href="/life" />
              <StatTile label="21 经历" value={`${counts.experiences}`} href="/experience" />
              <StatTile label="22 愿望" value={`${counts.wishes}`} href="/wishes" />
            </View>

            <Text style={styles.sectionTitle}>人生大事记</Text>
            <View style={styles.card}>
              <TextInput value={eraYear} onChangeText={setEraYear} keyboardType="number-pad" placeholder="年份" placeholderTextColor={palette.color.muted} style={styles.input} />
              <TextInput value={eraTitle} onChangeText={setEraTitle} placeholder="写下这一年的重要坐标…" placeholderTextColor={palette.color.muted} style={styles.input} />
              <Pressable style={[styles.primary, (!eraTitle.trim() || busy) ? styles.disabled : null]} disabled={!eraTitle.trim() || busy} onPress={() => void submitEra()}>
                <Text style={styles.primaryText}>+ 刻入大事记</Text>
              </Pressable>
            </View>

            {meta?.eraMilestones.map((item) => (
              <View key={item.id} style={styles.eraRow}>
                <Text style={styles.eraYear}>{item.year}</Text>
                <Text style={styles.eraTitle}>{item.title}</Text>
                <Pressable onPress={() => void deleteEra(item.id)} disabled={busy}>
                  <Text style={styles.danger}>删</Text>
                </Pressable>
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

function StatTile({
  label,
  value,
  href,
}: {
  label: string;
  value: string;
  href:
    | '/cinema'
    | '/novel'
    | '/music'
    | '/gaming'
    | '/travel'
    | '/lifelight'
    | '/studio'
    | '/food'
    | '/objects'
    | '/work'
    | '/events'
    | '/pets'
    | '/social'
    | '/life'
    | '/experience'
    | '/wishes';
}) {
  return (
    <Link href={href} asChild>
      <Pressable style={styles.statTile}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue}>{value}</Text>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.color.canvas },
  container: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 48, gap: 14 },
  back: { color: palette.color.muted, fontSize: 13 },
  kicker: { color: palette.color.cinema, fontSize: 11, letterSpacing: 2.2 },
  title: { color: palette.color.text, fontSize: 28, fontWeight: '600' },
  chapter: { color: palette.color.action, fontSize: 16, fontWeight: '500' },
  body: { color: palette.color.muted, fontSize: 14, lineHeight: 22 },
  note: { color: palette.color.muted, fontSize: 14 },
  spinner: { marginTop: 20, alignSelf: 'flex-start' },
  card: { padding: 16, borderWidth: 1, borderColor: palette.color.border, borderRadius: 8, backgroundColor: palette.color.surface, gap: 10 },
  label: { color: palette.color.muted, fontSize: 12 },
  input: { minHeight: 44, paddingHorizontal: 12, borderWidth: 1, borderColor: palette.color.border, borderRadius: 4, color: palette.color.text, fontSize: 15 },
  primary: { minHeight: 44, borderRadius: 4, alignItems: 'center', justifyContent: 'center', backgroundColor: palette.color.action },
  primaryText: { color: palette.color['action-text'], fontSize: 14, fontWeight: '600' },
  secondary: { minHeight: 40, borderWidth: 1, borderColor: palette.color.border, borderRadius: 4, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: palette.color.text, fontSize: 13 },
  disabled: { opacity: 0.45 },
  ok: { color: palette.color.ok, fontSize: 13 },
  error: { color: palette.color.danger, fontSize: 13 },
  sectionTitle: { color: palette.color.text, fontSize: 18, fontWeight: '600', marginTop: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: palette.color.cinema, borderRadius: 99, color: palette.color.action, fontSize: 12 },
  chipBtn: { paddingHorizontal: 10, paddingVertical: 6, borderWidth: 1, borderColor: palette.color.border, borderRadius: 99 },
  chipBtnActive: { borderColor: palette.color.action, backgroundColor: palette.color.cinema },
  chipBtnText: { color: palette.color.text, fontSize: 12 },
  statGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statTile: { width: '48%', padding: 14, borderWidth: 1, borderColor: palette.color.border, borderRadius: 8, backgroundColor: palette.color.surface, gap: 6 },
  statLabel: { color: palette.color.muted, fontSize: 12 },
  statValue: { color: palette.color.action, fontSize: 20, fontWeight: '600' },
  eraRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderWidth: 1, borderColor: palette.color.border, borderRadius: 8 },
  eraYear: { color: palette.color.action, fontSize: 18, fontWeight: '600', width: 52 },
  eraTitle: { color: palette.color.text, fontSize: 15, flex: 1 },
  danger: { color: palette.color.danger, fontSize: 13, paddingHorizontal: 8 },
});
