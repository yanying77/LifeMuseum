import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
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
import { nativeTokens } from '@lifemuseum/design-tokens/native';
import { HALL_REGISTRY, getHall } from '@lifemuseum/hall-registry';
import { useMuseum } from '../src/museum/museum-provider';

const HALL_ROUTES: Record<string, '/cinema' | '/travel'> = {
  cinema: '/cinema',
  travel: '/travel',
};

export default function Home() {
  const palette = nativeTokens[useColorScheme() === 'dark' ? 'dark' : 'light'];
  const { status, error, museum, entrances, saving, createMuseum } = useMuseum();
  const [name, setName] = useState('');

  const entranceCards = entrances
    .map((entrance) => ({ entrance, hall: getHall(entrance.hallCode) }))
    .filter((item) => item.hall !== undefined);

  const previewCards = HALL_REGISTRY.filter(
    (hall) => hall.availability === 'planned' && !entrances.some((entrance) => entrance.hallCode === hall.code),
  ).slice(0, 2);

  return (
    <View style={[styles.screen, { backgroundColor: palette.color.canvas }]}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text accessibilityRole="header" style={[styles.wordmark, { color: palette.color.text }]}>
          LifeMuseum / 人生博物馆
        </Text>
        <View style={[styles.line, { backgroundColor: palette.color.border }]} />

        {status === 'loading' && (
          <View style={styles.stateBlock}>
            <Text style={[styles.kicker, { color: palette.color.action }]}>OPENING</Text>
            <Text accessibilityRole="header" style={[styles.heading, { color: palette.color.text }]}>
              正在打开{'\n'}你的博物馆
            </Text>
            <ActivityIndicator style={styles.spinner} color={palette.color.action} />
            <Text style={[styles.copy, { color: palette.color.muted }]}>
              第一次打开需要初始化本地加密数据库。
            </Text>
          </View>
        )}

        {status === 'error' && (
          <View style={styles.stateBlock}>
            <Text style={[styles.kicker, { color: palette.color.cinema }]}>LOCAL DATABASE</Text>
            <Text accessibilityRole="header" style={[styles.heading, { color: palette.color.text }]}>
              本地数据库{'\n'}没能打开
            </Text>
            <Text style={[styles.copy, { color: palette.color.muted }]}>{error}</Text>
            <Text style={[styles.note, { color: palette.color.muted }]}>
              你的记录没有被修改。完全关闭应用后再打开可以再试一次。
            </Text>
          </View>
        )}

        {status === 'onboarding' && (
          <View style={styles.stateBlock}>
            <Text style={[styles.kicker, { color: palette.color.action }]}>第一间展厅</Text>
            <Text accessibilityRole="header" style={[styles.heading, { color: palette.color.text }]}>
              给这座博物馆{'\n'}起一个名字。
            </Text>
            <Text style={[styles.copy, { color: palette.color.muted }]}>
              不需要账号，不需要手机号，也不会联网。名字只保存在这台设备上。
            </Text>
            <Text style={[styles.label, { color: palette.color.muted }]}>博物馆名字</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="我的人生博物馆"
              placeholderTextColor={palette.color.muted}
              maxLength={100}
              autoCorrect={false}
              accessibilityLabel="博物馆名字"
              style={[styles.input, { color: palette.color.text, backgroundColor: palette.color.surface, borderColor: palette.color.border }]}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: saving }}
              disabled={saving}
              onPress={() => { void createMuseum(name.trim() || '我的人生博物馆'); }}
              style={[styles.primary, { backgroundColor: palette.color.action, opacity: saving ? 0.6 : 1 }]}
            >
              <Text style={[styles.primaryText, { color: palette.color['action-text'] }]}>
                {saving ? '正在建馆…' : '开始建馆'}
              </Text>
            </Pressable>
            {error ? <Text style={[styles.note, { color: palette.color.cinema }]}>{error}</Text> : null}
            <Text style={[styles.note, { color: palette.color.muted }]}>
              现在只会创建一间空博物馆。影视馆和旅游馆已经可以记录内容。
            </Text>
          </View>
        )}

        {status === 'ready' && museum && (
          <>
            <Text style={[styles.kicker, { color: palette.color.action }]}>一座属于你的人生博物馆</Text>
            <Text accessibilityRole="header" style={[styles.heading, { color: palette.color.text }]}>
              {museum.name}
            </Text>
            <Text style={[styles.copy, { color: palette.color.muted }]}>
              喜欢的作品、去过的地方、想留下的瞬间。这里会成为一座只属于你的人生博物馆。
            </Text>

            <View style={styles.sectionHead}>
              <Text style={[styles.sectionTitle, { color: palette.color.text }]}>从第一间展厅开始</Text>
              <Text style={[styles.counter, { color: palette.color.muted }]}>
                {String(entrances.length).padStart(2, '0')} / 22
              </Text>
            </View>

            {entranceCards.map(({ entrance, hall }) => hall && (
              <View key={entrance.hallCode} style={[styles.card, { backgroundColor: palette.color.surface, borderColor: palette.color.border }]}>
                <Text style={[styles.cardNumber, { color: palette.color.cinema }]}>
                  {String(hall.sortOrder).padStart(2, '0')} · 已开放
                </Text>
                <Text accessibilityRole="header" style={[styles.cardTitle, { color: palette.color.text }]}>{hall.title}</Text>
                <Text style={[styles.cardCopy, { color: palette.color.muted }]}>{hall.summary}</Text>
                <Link href={HALL_ROUTES[hall.code] ?? '/'} accessibilityLabel={`进入${hall.title}馆`} style={[styles.cardLink, { color: palette.color.action }]}>
                  进入展厅 ↗
                </Link>
              </View>
            ))}

            {previewCards.map((hall) => (
              <View key={hall.code} style={[styles.card, styles.cardMuted, { borderColor: palette.color.border }]}>
                <Text style={[styles.cardNumber, { color: palette.color.muted }]}>
                  {String(hall.sortOrder).padStart(2, '0')} · 筹备中
                </Text>
                <Text accessibilityRole="header" style={[styles.cardTitle, { color: palette.color.text }]}>{hall.title}</Text>
                <Text style={[styles.cardCopy, { color: palette.color.muted }]}>{hall.summary}</Text>
                <Text style={[styles.cardLink, { color: palette.color.muted }]}>尚未开放</Text>
              </View>
            ))}

            <Text style={[styles.note, { color: palette.color.muted }]}>
              记录只保存在这台设备上。请定期导出加密备份，不要把唯一的生活记录留在一台设备里。
            </Text>

            <Link href="/backup" style={[styles.cardLink, { color: palette.color.action }]}>
              备份与恢复 ↗
            </Link>

            {__DEV__ && (
              <Link href="/storage-spike" style={[styles.devLink, { color: palette.color.action }]}>
                开发诊断：本地加密 ↗
              </Link>
            )}
          </>
        )}
      </ScrollView>

      {status === 'ready' && (
        <>
          <Link href="/cinema" asChild accessibilityLabel="新增一条记录">
            <Pressable style={[styles.fab, { backgroundColor: palette.color.action }]}>
              <Text style={[styles.fabText, { color: palette.color['action-text'] }]}>＋ 记录</Text>
            </Pressable>
          </Link>
          <View style={[styles.tabBar, { backgroundColor: palette.color.surface, borderColor: palette.color.border }]}>
            <View style={styles.tab}><Text style={[styles.tabActive, { color: palette.color.action }]}>博物馆</Text></View>
            <View style={styles.tab}><Text style={[styles.tabIdle, { color: palette.color.muted }]}>时间线</Text></View>
            <View style={styles.tab}><Text style={[styles.tabIdle, { color: palette.color.muted }]}>我的</Text></View>
          </View>
        </>
      )}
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
  stateBlock: { paddingTop: nativeTokens.light.space.card },
  kicker: { fontSize: nativeTokens.light.type.kicker, letterSpacing: 2, fontWeight: '600' },
  heading: {
    fontSize: nativeTokens.light.type.display,
    lineHeight: nativeTokens.light.type.display * 1.32,
    letterSpacing: -1.6,
    marginTop: nativeTokens.light.space.card,
    fontWeight: '500',
  },
  copy: { fontSize: nativeTokens.light.type.body, lineHeight: nativeTokens.light.type.body * 1.8, marginTop: nativeTokens.light.space.gap },
  spinner: { marginTop: nativeTokens.light.space.page, alignSelf: 'flex-start' },
  label: { fontSize: nativeTokens.light.type.note, letterSpacing: 1.4, marginTop: nativeTokens.light.space.page },
  input: {
    minHeight: 52,
    marginTop: nativeTokens.light.space.gap / 2,
    paddingHorizontal: nativeTokens.light.space.gap,
    borderRadius: 14,
    borderWidth: 1,
    fontSize: nativeTokens.light.type.body,
  },
  primary: {
    minHeight: 52,
    marginTop: nativeTokens.light.space.gap,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: nativeTokens.light.type.body, fontWeight: '600' },
  note: {
    fontSize: nativeTokens.light.type.note,
    lineHeight: nativeTokens.light.type.note * 1.9,
    marginTop: nativeTokens.light.space.page,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: nativeTokens.light.space.page * 2,
    marginBottom: nativeTokens.light.space.gap,
  },
  sectionTitle: { fontSize: nativeTokens.light.type.card * 0.72, fontWeight: '500' },
  counter: { fontSize: nativeTokens.light.type.note, letterSpacing: 1.2 },
  card: {
    minHeight: 176,
    marginTop: nativeTokens.light.space.gap,
    borderRadius: nativeTokens.light.radius.surface,
    borderWidth: 1,
    padding: nativeTokens.light.space.card,
  },
  cardMuted: { backgroundColor: 'transparent' },
  cardNumber: { fontSize: nativeTokens.light.type.note, letterSpacing: 1.6 },
  cardTitle: { fontSize: nativeTokens.light.type.card * 0.86, marginTop: nativeTokens.light.space.gap / 2, fontWeight: '500' },
  cardCopy: { fontSize: nativeTokens.light.type.small, lineHeight: nativeTokens.light.type.small * 1.7, marginTop: nativeTokens.light.space.gap / 2 },
  cardLink: { fontSize: nativeTokens.light.type.small, marginTop: nativeTokens.light.space.gap, minHeight: 44, textAlignVertical: 'center' },
  devLink: { fontSize: nativeTokens.light.type.small, minHeight: 44, marginTop: nativeTokens.light.space.gap },
  fab: {
    position: 'absolute',
    right: nativeTokens.light.space.page,
    bottom: nativeTokens.light.space.page * 2.6,
    minHeight: 52,
    paddingHorizontal: nativeTokens.light.space.card,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fabText: { fontSize: nativeTokens.light.type.body, fontWeight: '600' },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingBottom: nativeTokens.light.space.gap,
    paddingTop: nativeTokens.light.space.gap / 2,
  },
  tab: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  tabActive: { fontSize: nativeTokens.light.type.small, fontWeight: '600' },
  tabIdle: { fontSize: nativeTokens.light.type.small },
});
