import { Link } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ScrollView, StyleSheet, Text, View, useColorScheme } from 'react-native';
import { nativeTokens } from '@lifemuseum/design-tokens/native';

export default function Home() {
  const palette = nativeTokens[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return (
    <ScrollView contentContainerStyle={[styles.container, { backgroundColor: palette.color.canvas }]}>
      <StatusBar style="auto" />
      <Text accessibilityRole="header" style={[styles.wordmark, { color: palette.color.text }]}>LifeMuseum / 人生博物馆</Text>
      <View style={[styles.line, { backgroundColor: palette.color.border }]} />
      <Text style={[styles.kicker, { color: palette.color.action }]}>PHASE 00 · 建馆进行中</Text>
      <Text accessibilityRole="header" style={[styles.heading, { color: palette.color.text }]}>把日子，{'\n'}认真收藏起来。</Text>
      <Text style={[styles.copy, { color: palette.color.muted }]}>喜欢的作品、去过的地方、想留下的瞬间。这里会成为一座只属于你的人生博物馆。</Text>
      <View style={[styles.card, { backgroundColor: palette.color.surface, borderColor: palette.color.border }]}>
        <Text style={[styles.cardNumber, { color: palette.color.cinema }]}>01 / 22</Text>
        <Text accessibilityRole="header" style={[styles.cardTitle, { color: palette.color.text }]}>影视馆</Text>
        <Text style={[styles.cardCopy, { color: palette.color.muted }]}>从一部电影开始，记住看它的那一天。</Text>
        <Link href="/cinema" accessibilityLabel="进入影视馆" style={[styles.link, { color: palette.color.action }]}>进入展厅 ↗</Link>
      </View>
      <Text style={[styles.footer, { color: palette.color.muted }]}>先验证本地数据库、加密与备份。完整记录体验将在 Sprint 01 开放。</Text>
      {__DEV__ && <Link href="/storage-spike" style={[styles.link, { color: palette.color.action }]}>开发诊断：本地加密 ↗</Link>}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingHorizontal: nativeTokens.light.space.page, paddingTop: nativeTokens.light.space.page * 2, paddingBottom: nativeTokens.light.space.page + nativeTokens.light.space.gap },
  wordmark: { fontSize: nativeTokens.light.type.body, fontWeight: '600' },
  line: { height: 1, marginTop: nativeTokens.light.space.gap, marginBottom: nativeTokens.light.space.page * 2 },
  kicker: { fontSize: nativeTokens.light.type.kicker, letterSpacing: 2, fontWeight: '600' },
  heading: { fontSize: nativeTokens.light.type.display, lineHeight: nativeTokens.light.type.display * 1.4, letterSpacing: -2, marginTop: nativeTokens.light.space.card, fontWeight: '500' },
  copy: { fontSize: nativeTokens.light.type.body, lineHeight: nativeTokens.light.type.body * 1.9, marginTop: nativeTokens.light.space.card },
  card: { minHeight: nativeTokens.light.space.page * 7, marginTop: nativeTokens.light.space.page * 2, borderRadius: nativeTokens.light.radius.surface, borderWidth: 1, padding: nativeTokens.light.space.card },
  cardNumber: { fontSize: nativeTokens.light.type.note, letterSpacing: 2 },
  cardTitle: { fontSize: nativeTokens.light.type.card, marginTop: nativeTokens.light.space.card },
  cardCopy: { fontSize: nativeTokens.light.type.small, lineHeight: nativeTokens.light.type.small * 1.7, marginTop: nativeTokens.light.space.gap / 2 },
  link: { alignSelf: 'flex-end', fontSize: nativeTokens.light.type.small, marginTop: nativeTokens.light.space.gap, minHeight: 44, textAlignVertical: 'center' },
  footer: { fontSize: nativeTokens.light.type.note, lineHeight: nativeTokens.light.type.note * 1.8, marginTop: nativeTokens.light.space.page + nativeTokens.light.space.gap },
});
