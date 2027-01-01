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
  listPetEntries,
  savePetEntry,
  setPetEntryTrashed,
  type PetEntry,
} from '@lifemuseum/application';
import {
  PET_SPECIES,
  PET_SPECIES_LABELS,
  PET_STAGE_LABELS,
  type PetCompanionStage,
  type PetSpecies,
} from '@lifemuseum/domain';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';
import { getMobileStore } from '../src/museum/store-singleton';
import { createMobileHallsPorts } from '../src/museum/halls-ports';

const palette = hallPalette;

export default function MobilePetsScreen() {
  const { museum, profile } = useMuseum();
  const [entries, setEntries] = useState<readonly PetEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [species, setSpecies] = useState<PetSpecies>('cat');
  const [stage, setStage] = useState<PetCompanionStage>('together');
  const [breed, setBreed] = useState('');
  const [fav, setFav] = useState('');
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!museum) return;
    const ports = createMobileHallsPorts(await getMobileStore());
    setEntries(await listPetEntries(ports, museum.id));
    setLoading(false);
  }, [museum]);

  useEffect(() => {
    if (!museum) return;
    void refresh().catch((cause: unknown) => {
      setError(cause instanceof Error ? cause.message : '读取宠物档案失败');
      setLoading(false);
    });
  }, [museum, refresh]);

  async function handleSave() {
    if (!museum || !name.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await savePetEntry(ports, {
        museumId: museum.id,
        name: name.trim(),
        species,
        stage,
        breedOrColor: breed.trim() || null,
        favoriteThing: fav.trim() || null,
        metDate: stage === 'memorial' ? null : new Date().toISOString().slice(0, 10),
        palette: stage === 'memorial' ? 'starlight_gold' : 'cream_amber',
        story: fav.trim() || null,
        timezoneId: profile?.timezoneId ?? 'Asia/Shanghai',
      });
      setName('');
      setBreed('');
      setFav('');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '建立宠物档案失败');
    } finally {
      setSaving(false);
    }
  }

  async function handleTrash(id: string) {
    if (!museum || saving) return;
    setSaving(true);
    try {
      const ports = createMobileHallsPorts(await getMobileStore());
      await setPetEntryTrashed(ports, { museumId: museum.id, entryId: id, trashed: true });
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
        <Text style={styles.kicker}>18 · 宠物陪伴纪念馆</Text>
        <Text style={styles.title}>陪过你的小生命</Text>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>建立伙伴肖像档案</Text>
          <View style={styles.pills}>
            {PET_SPECIES.slice(0, 6).map((sp) => (
              <Pressable
                key={sp.code}
                style={[styles.pill, species === sp.code ? styles.pillActive : null]}
                onPress={() => setSpecies(sp.code)}
              >
                <Text style={styles.pillText}>{sp.label}</Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.pills}>
            {(Object.keys(PET_STAGE_LABELS) as PetCompanionStage[]).map((st) => (
              <Pressable
                key={st}
                style={[styles.pill, stage === st ? styles.pillActive : null]}
                onPress={() => setStage(st)}
              >
                <Text style={styles.pillText}>{PET_STAGE_LABELS[st]}</Text>
              </Pressable>
            ))}
          </View>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="伙伴名字（例如：团子 / 旺财）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={breed}
            onChangeText={setBreed}
            placeholder="花色或品种（可选）"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <TextInput
            value={fav}
            onChangeText={setFav}
            placeholder="它最喜欢做的一件事（不强制任何伤心细节）…"
            placeholderTextColor={palette.color.muted}
            style={styles.input}
          />
          <Pressable
            disabled={saving || !name.trim()}
            onPress={() => { void handleSave(); }}
            style={[styles.primary, (saving || !name.trim()) ? styles.disabled : null]}
          >
            <Text style={styles.primaryText}>{saving ? '建档中…' : '+ 点亮伙伴肖像章'}</Text>
          </Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
        </View>

        {loading ? (
          <ActivityIndicator color={palette.color.action} style={{ marginTop: 24 }} />
        ) : entries.length === 0 ? (
          <Text style={styles.empty}>纪念馆目前安静空旷，为曾温暖过你的小生命留下一座小窝吧。</Text>
        ) : (
          entries.map((item) => (
            <View key={item.id} style={styles.medallion}>
              <Text style={styles.itemKicker}>
                {PET_SPECIES_LABELS[item.metadata.species]} · {PET_STAGE_LABELS[item.metadata.stage]}
              </Text>
              <Text style={styles.itemTitle}>{item.name}</Text>
              {item.metadata.breedOrColor ? <Text style={styles.itemSub}>{item.metadata.breedOrColor}</Text> : null}
              {item.metadata.favoriteThing || item.story ? (
                <Text style={styles.itemBody}>{item.metadata.favoriteThing ?? item.story}</Text>
              ) : null}
              <Pressable onPress={() => { void handleTrash(item.id); }} style={styles.trashBtn}>
                <Text style={styles.trashText}>移入回收站</Text>
              </Pressable>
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
  medallion: { padding: 16, borderRadius: 10, borderWidth: 1, borderColor: palette.color.cinema, backgroundColor: palette.color.surface, gap: 6 },
  itemKicker: { color: palette.color.cinema, fontSize: 11 },
  itemTitle: { color: palette.color.text, fontSize: 18, fontWeight: '500' },
  itemSub: { color: palette.color.muted, fontSize: 12 },
  itemBody: { color: palette.color.text, fontSize: 14, lineHeight: 22, opacity: 0.85 },
  trashBtn: { alignSelf: 'flex-start', paddingVertical: 4 },
  trashText: { color: palette.color.muted, fontSize: 12 },
});
