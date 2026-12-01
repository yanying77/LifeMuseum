# Sprint 00｜Development Build 证据与阻断

## 当前阶段

- Expo SDK 57 的 `expo-sqlite` 配置启用 `useSQLCipher: true`，并包含 `expo-dev-client`。
- 配置校验：`pnpm check:native` 通过；Android prebuild 在 Windows 完成，`android/gradle.properties` 含 `expo.sqlite.useSQLCipher=true`；Android JS bundle 导出通过。
- iOS prebuild 在 Windows 被 Expo 拒绝，macOS CI 任务尚未运行；本地尚无 iOS 原生工程。
- Expo CLI `whoami` 报“Not logged in”；环境没有 `EXPO_TOKEN`、`ANDROID_HOME`、`adb`。本地无法产出可安装的 Android APK，也无法在 Windows 产出 iOS IPA。
- GitHub Actions 已预留手动 `workflow_dispatch` Android debug APK 与无签名 iOS 模拟器 `.app` 构建，并上传构建产物。Android 路径无需 Expo 登录；iOS 模拟器版本不能安装在 iPhone 上。仓库目前尚无 GitHub remote，工作流未运行，两个二进制都尚未生成。
- 曾尝试本地下载 Android 官方命令行工具，测试下载速率约 75 KB/s；完整包约 156 MB，耗时过长，已停止传输。忽略目录 `.toolchain/` 内留下未完成的缓存，不是可用 SDK。
- 真机 SQLCipher Gate、备份恢复 Gate 和 Web Storage Gate 仍为 `NOT TESTED`。

## 真机 EAS 构建命令（需有 Expo 登录和签名能力）

```powershell
cd F:\ProjectOfAll\记录人生\lifemuseum\apps\mobile
pnpm dlx eas-cli@24.5.0 whoami
pnpm dlx eas-cli@24.5.0 build --profile development --platform android --non-interactive
pnpm dlx eas-cli@24.5.0 build --profile development --platform ios --non-interactive
```

执行前应确认项目已归属你的 Expo 账号并已配置 `extra.eas.projectId`，避免 CLI 在不知情时创建或绑定别人的云项目。iOS 真机还需 Apple 开发者签名、Provisioning Profile 和注册设备。Android 可使用 EAS 签名托管，或者本地 Android SDK + Java + signing 配置。构建产生的二进制必须填写 URL、SHA-256 和设备安装结果。

仓库接入 GitHub 后，可手动运行 `.github/workflows/ci.yml` 的 `workflow_dispatch`；它会尝试编译 Android APK 和 iOS 模拟器 `.app`。下载 artifact 后分别在 Android 设备和 iOS 模拟器安装测试。首次 CI 结果需要实际检查，配置存在并不等于编译已通过。iPhone 真机仍需上面的签名流程。

## 真机测试最低证据

| 平台 | Build URL/SHA | 设备/OS | Development Client | SQLCipher runtime | 加密/迁移/恢复 | Gate |
|---|---|---|---|---|---|---|
| iOS | 未生成 | 未连接 | 未验证 | 未验证 | 未验证 | NOT TESTED |
| Android | 未生成 | 未连接 | 未验证 | 未验证 | 未验证 | NOT TESTED |

设备测试：参考父目录启动包 [SQLCipher 与 Web Spike 矩阵](../../../../LifeMuseum_Phase0_工程启动包_V1.0/10_SQLCipher与Web本地存储Spike方案.md)。
