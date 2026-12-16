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
} from 'react-native';
import { getHall } from '@lifemuseum/hall-registry';
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';

const HALL_ROUTES: Record<string, '/cinema' | '/travel'> = {
  cinema: '/cinema',
  travel: '/travel',
};

const palette = hallPalette;

export default function Home() {
  const { status, error, museum, entrances, saving, createMuseum } = useMuseum();
  const [name, setName] = useState('');

  const openHalls = entrances
    .map((entrance) => getHall(entrance.hallCode))
    .filter((hall) => hall !== undefined);

  return (
    <View style={styles.screen}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={styles.container}>
        <Text accessibilityRole="header" style={styles.wordmark}>LifeMuseum</Text>
        <View style={styles.line} />

        {status === 'loading' ? (
          <View style={styles.block}>
            <Text style={styles.kicker}>正在打开</Text>
            <ActivityIndicator style={styles.spinner} color={palette.color.action} />
          </View>
        ) : null}

        {status === 'error' ? (
          <View style={styles.block}>
            <Text style={styles.kicker}>本地数据库</Text>
            <Text style={styles.title}>没能打开</Text>
            <Text style={styles.body}>{error}</Text>
            <Text style={styles.note}>记录没有被修改。完全关闭应用后再打开可以再试一次。</Text>
          </View>
        ) : null}

        {status === 'onboarding' ? (
          <View style={styles.block}>
            <Text style={styles.kicker}>第一间展厅</Text>
            <Text style={styles.title}>给博物馆起个名字</Text>
            <Text style={styles.label}>名字</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="我的人生博物馆"
              placeholderTextColor={palette.color.muted}
              maxLength={100}
              autoCorrect={false}
              accessibilityLabel="博物馆名字"
              style={styles.input}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: saving }}
              disabled={saving}
              onPress={() => { void createMuseum(name.trim() || '我的人生博物馆'); }}
              style={[styles.primary, saving ? styles.disabled : null]}
            >
              <Text style={styles.primaryText}>{saving ? '正在建馆' : '开始建馆'}</Text>
            </Pressable>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Text style={styles.note}>只保存在这台设备上。</Text>
          </View>
        ) : null}

        {status === 'ready' && museum ? (
          <View style={styles.block}>
            <Text style={styles.kicker}>{museum.name}</Text>
            <Text style={styles.title}>展厅</Text>

            <View style={styles.grid}>
              {openHalls.map((hall) => hall && (
                <Link key={hall.code} href={HALL_ROUTES[hall.code] ?? '/'} asChild accessibilityLabel={`进入${hall.title}`}>
                  <Pressable style={styles.cell}>
                    <Text style={styles.cellIndex}>{String(hall.sortOrder).padStart(2, '0')}</Text>
                    <Text style={styles.cellTitle}>{hall.title}</Text>
                    <Text style={styles.cellAction}>进入</Text>
                  </Pressable>
                </Link>
              ))}
            </View>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>备份</Text>
              <Link href="/backup" style={styles.rowLink}>导出与恢复</Link>
            </View>

            <Text style={styles.note}>只保存在这台设备上。定期导出备份。</Text>

            {__DEV__ ? (
              <Link href="/storage-spike" style={styles.rowLink}>开发诊断</Link>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.color.canvas },
  container: { paddingHorizontal: 20, paddingTop: 56, paddingBottom: 48 },
  wordmark: { color: palette.color.text, fontSize: 12, letterSpacing: 3, fontWeight: '600' },
  line: { height: 1, marginTop: 14, marginBottom: 40, backgroundColor: palette.color.border, opacity: 0.4 },
  block: { gap: 0 },
  kicker: { color: palette.color.cinema, fontSize: 11, letterSpacing: 2.4 },
  title: { color: palette.color.text, fontSize: 30, lineHeight: 40, marginTop: 12, fontWeight: '500', letterSpacing: 0.4 },
  body: { color: palette.color.muted, fontSize: 15, lineHeight: 26, marginTop: 12 },
  spinner: { marginTop: 24, alignSelf: 'flex-start' },
  label: { color: palette.color.muted, fontSize: 12, letterSpacing: 1.2, marginTop: 32 },
  input: {
    minHeight: 48,
    marginTop: 8,
    paddingHorizontal: 12,
    borderRadius: 2,
    borderWidth: 1,
    borderColor: palette.color.border,
    color: palette.color.text,
    fontSize: 16,
    backgroundColor: 'transparent',
  },
  primary: {
    minHeight: 48,
    marginTop: 16,
    borderRadius: 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: palette.color.action,
  },
  disabled: { opacity: 0.5 },
  primaryText: { color: palette.color['action-text'], fontSize: 14, fontWeight: '600', letterSpacing: 1.2 },
  error: { color: '#e7a593', fontSize: 13, marginTop: 12 },
  note: { color: palette.color.muted, fontSize: 12, lineHeight: 22, marginTop: 28 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 24, borderTopWidth: 1, borderLeftWidth: 1, borderColor: palette.color.border },
  cell: { width: '50%', minHeight: 108, padding: 16, borderRightWidth: 1, borderBottomWidth: 1, borderColor: palette.color.border, justifyContent: 'space-between' },
  cellIndex: { color: palette.color.cinema, fontSize: 10, letterSpacing: 2 },
  cellTitle: { color: palette.color.text, fontSize: 20, fontWeight: '500', marginTop: 10 },
  cellAction: { color: palette.color.muted, fontSize: 12, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, marginTop: 24, borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.color.border },
  rowLabel: { color: palette.color.text, fontSize: 14 },
  rowLink: { color: palette.color.action, fontSize: 13, minHeight: 44, textAlignVertical: 'center', marginTop: 8 },
});
