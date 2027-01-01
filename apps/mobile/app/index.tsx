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
import { useMuseum } from '../src/museum/museum-provider';
import { hallPalette } from '../src/museum/hall-theme';

const OPEN_MOBILE_HALLS: readonly {
  readonly num: string;
  readonly title: string;
  readonly sub: string;
  readonly href:
    | '/self'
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
}[] = [
  { num: '02', title: '影视', sub: '观看与票根', href: '/cinema' },
  { num: '03', title: '小说', sub: '书房与金句', href: '/novel' },
  { num: '04', title: '音乐', sub: '黑胶与现场', href: '/music' },
  { num: '05', title: '游戏', sub: '卡带与白金', href: '/gaming' },
  { num: '06', title: '旅游', sub: '足迹与坐标', href: '/travel' },
  { num: '07·08·15', title: '生命之光', sub: '运动 · 才艺 · 学习', href: '/lifelight' },
  { num: '09·10', title: '光影画廊', sub: '摄影与艺术', href: '/studio' },
  { num: '11', title: '美食', sub: '风味与食谱', href: '/food' },
  { num: '12·13·14', title: '器物美学', sub: '穿搭 · 收藏 · 科技', href: '/objects' },
  { num: '16', title: '工作', sub: '工牌与造物履迹', href: '/work' },
  { num: '17', title: '现场票根', sub: '演出 · 展览 · 赛事', href: '/events' },
  { num: '18', title: '宠物', sub: '陪伴与星光纪念', href: '/pets' },
  { num: '19', title: '社交', sub: '私密同行人物志', href: '/social' },
  { num: '20', title: '生活', sub: '日常拍立得与空间', href: '/life' },
  { num: '21', title: '经历', sub: '第一次与转折碑林', href: '/experience' },
  { num: '22', title: '星愿灯塔', sub: '全馆愿望聚合', href: '/wishes' },
];

const palette = hallPalette;

export default function Home() {
  const { status, error, museum, saving, createMuseum, renameMuseum } = useMuseum();
  const [name, setName] = useState('');
  const [editingName, setEditingName] = useState(false);
  const [renameDraft, setRenameDraft] = useState('');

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
            <View style={styles.nameRow}>
              <Text style={styles.kicker}>{museum.name}</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => { setRenameDraft(museum.name); setEditingName((open) => !open); }}
              >
                <Text style={styles.renameToggle}>{editingName ? '取消' : '改名'}</Text>
              </Pressable>
            </View>
            {editingName ? (
              <View style={styles.renameBox}>
                <TextInput
                  value={renameDraft}
                  onChangeText={setRenameDraft}
                  maxLength={100}
                  accessibilityLabel="修改博物馆名字"
                  style={styles.input}
                />
                <Pressable
                  accessibilityRole="button"
                  disabled={saving || !renameDraft.trim()}
                  onPress={() => {
                    void renameMuseum(renameDraft.trim()).then(() => setEditingName(false)).catch(() => undefined);
                  }}
                  style={[styles.primary, (saving || !renameDraft.trim()) ? styles.disabled : null]}
                >
                  <Text style={styles.primaryText}>{saving ? '保存中' : '保存名字'}</Text>
                </Pressable>
              </View>
            ) : null}
            <Text style={styles.title}>展厅（22 / 22 全馆开放）</Text>

            <Link href="/self" asChild accessibilityLabel="进入01我馆与人生全景">
              <Pressable style={styles.selfBanner}>
                <Text style={styles.cellIndex}>01 · 我 · 人生全景主页</Text>
                <Text style={styles.cellTitle}>馆长档案、全景统计与大事记</Text>
                <Text style={styles.cellAction}>查看人生全景 →</Text>
              </Pressable>
            </Link>

            <View style={styles.grid}>
              {OPEN_MOBILE_HALLS.map((hall) => (
                <Link key={hall.href} href={hall.href} asChild accessibilityLabel={`进入${hall.title}`}>
                  <Pressable style={styles.cell}>
                    <Text style={styles.cellIndex}>{hall.num}</Text>
                    <Text style={styles.cellTitle}>{hall.title}</Text>
                    <Text style={styles.cellAction}>{hall.sub}</Text>
                  </Pressable>
                </Link>
              ))}
            </View>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>21 时间线</Text>
              <Link href="/timeline" style={styles.rowLink}>全部记录与快速记录</Link>
            </View>

            <View style={styles.row}>
              <Text style={styles.rowLabel}>档案金库</Text>
              <Link href="/backup" style={styles.rowLink}>本地加密导出与恢复</Link>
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
  error: { color: palette.color.danger, fontSize: 13, marginTop: 12 },
  note: { color: palette.color.muted, fontSize: 12, lineHeight: 22, marginTop: 28 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, borderTopWidth: 1, borderLeftWidth: 1, borderColor: palette.color.border },
  selfBanner: { marginTop: 20, padding: 16, borderWidth: 1, borderColor: palette.color.cinema, borderRadius: 6, backgroundColor: palette.color.surface },
  cell: { width: '50%', minHeight: 108, padding: 16, borderRightWidth: 1, borderBottomWidth: 1, borderColor: palette.color.border, justifyContent: 'space-between' },
  cellIndex: { color: palette.color.cinema, fontSize: 10, letterSpacing: 2 },
  cellTitle: { color: palette.color.text, fontSize: 20, fontWeight: '500', marginTop: 10 },
  cellAction: { color: palette.color.muted, fontSize: 12, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, marginTop: 16, borderTopWidth: 1, borderBottomWidth: 1, borderColor: palette.color.border },
  rowLabel: { color: palette.color.text, fontSize: 14 },
  rowLink: { color: palette.color.action, fontSize: 13, minHeight: 44, textAlignVertical: 'center', marginTop: 8 },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  renameToggle: { color: palette.color.muted, fontSize: 12, paddingVertical: 6 },
  renameBox: { marginTop: 8, marginBottom: 12 },
});
