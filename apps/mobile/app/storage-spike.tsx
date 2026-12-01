import { useState } from 'react';
import { Link } from 'expo-router';
import { getRandomBytesAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import * as SQLite from 'expo-sqlite';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { runSqlCipherProbe, type ProbeReport } from '../src/storage/sqlcipher-probe';

const keyName = 'lifemuseum_phase0_sqlcipher_probe_key_v1';
const databaseName = 'lifemuseum_phase0_sqlcipher_probe.db';

export default function StorageSpike() {
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<ProbeReport | null>(null);
  const [message, setMessage] = useState('尚未运行。此实验只操作隔离的诊断数据库。');

  async function run() {
    setRunning(true);
    setReport(null);
    try {
      const result = await runSqlCipherProbe({
        open: () => SQLite.openDatabaseAsync(databaseName),
        readKey: () => SecureStore.getItemAsync(keyName),
        saveKey: (hex) => SecureStore.setItemAsync(keyName, hex),
        randomBytes: getRandomBytesAsync,
      });
      setReport(result);
      setMessage('加密库打开、写入和重开检查完成。仍须执行文件头、错误密钥、迁移和备份测试。');
    } catch {
      setMessage('诊断失败。没有确认本机加密能力；请勿将此结果视为 SQLCipher 通过。');
    } finally {
      setRunning(false);
    }
  }

  return <ScrollView contentContainerStyle={styles.container}>
    <Text style={styles.kicker}>PHASE 0 · NATIVE STORAGE</Text>
    <Text accessibilityRole="header" style={styles.title}>SQLCipher 真机诊断</Text>
    <Text style={styles.copy}>需要 Development Build。此页不显示或记录密钥，只报告加密库能否重开。诊断数据库与正式人生记录分离。</Text>
    <Pressable accessibilityRole="button" disabled={running} onPress={() => void run()} style={styles.button}>
      <Text style={styles.buttonText}>{running ? '正在验证…' : '开始诊断'}</Text>
    </Pressable>
    <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text>
    {report && <View style={styles.report}>
      <Text>SQLCipher runtime: {report.cipherVersion}</Text>
      <Text>重开读取: {report.reopened ? '通过' : '失败'}</Text>
      <Text>记录数: {report.rowCount}</Text>
      <Text>外键: {report.foreignKeysEnabled ? '启用' : '未启用'}</Text>
    </View>}
    <Link href="/" style={styles.back}>返回人生博物馆</Link>
  </ScrollView>;
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 28, gap: 24, backgroundColor: '#f5f2eb' },
  kicker: { fontSize: 12, letterSpacing: 2, color: '#8b6c3d' },
  title: { fontSize: 34, color: '#22211e' },
  copy: { fontSize: 15, lineHeight: 25, color: '#5c5a54' },
  button: { alignSelf: 'flex-start', paddingHorizontal: 22, paddingVertical: 14, backgroundColor: '#29251f', borderRadius: 12 },
  buttonText: { color: '#ffffff', fontSize: 15 },
  report: { gap: 12, padding: 20, borderRadius: 12, backgroundColor: '#ffffff' },
  back: { marginTop: 24, color: '#7c5b2e' },
});
