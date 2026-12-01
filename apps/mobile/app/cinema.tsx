import { Link } from 'expo-router';
import { ScrollView, StyleSheet, Text, useColorScheme } from 'react-native';
import { nativeTokens } from '@lifemuseum/design-tokens/native';

export default function CinemaBootstrap() {
  const palette = nativeTokens[useColorScheme() === 'dark' ? 'dark' : 'light'];
  return <ScrollView contentContainerStyle={[styles.container, { backgroundColor: palette.color.canvas }]}>
    <Text style={[styles.kicker, { color: palette.color.cinema }]}>HALL 01 / CINEMA</Text>
    <Text accessibilityRole="header" style={[styles.title, { color: palette.color.text }]}>影视馆，{'\n'}正在建造。</Text>
    <Text style={[styles.body, { color: palette.color.muted }]}>电影、电视剧、动漫和纪录片会在这里留下个人观看记录。现在先验证设备本地存储与恢复。</Text>
    <Link href="/" style={[styles.back, { color: palette.color.action }]}>← 回到人生博物馆</Link>
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, paddingTop: nativeTokens.light.space.page * 4, paddingHorizontal: nativeTokens.light.space.page },
  kicker: { fontSize: nativeTokens.light.type.note, letterSpacing: 2 },
  title: { fontSize: nativeTokens.light.type.display, lineHeight: nativeTokens.light.type.display * 1.4, marginTop: nativeTokens.light.space.card },
  body: { fontSize: nativeTokens.light.type.body, lineHeight: nativeTokens.light.type.body * 1.9, marginTop: nativeTokens.light.space.gap },
  back: { fontSize: nativeTokens.light.type.body, minHeight: 44, marginTop: nativeTokens.light.space.page + nativeTokens.light.space.gap },
});
