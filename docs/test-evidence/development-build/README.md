# Sprint 00｜Development Build 证据与阻断

## 当前阶段

- Expo SDK 57 的 `expo-sqlite` 配置启用 `useSQLCipher: true`，并包含 `expo-dev-client`。
- 配置校验：`pnpm check:native` 通过；Android prebuild 在 Windows 完成，`android/gradle.properties` 含 `expo.sqlite.useSQLCipher=true`；Android JS bundle 导出通过。
- [首次 push CI](https://github.com/yanying77/LifeMuseum/actions/runs/46569785114) 的 workspace 和 macOS iOS prebuild 均成功。
- [首次手动原生构建](https://github.com/yanying77/LifeMuseum/actions/runs/46569819771) 的四个任务均成功，Android APK 与无签名 iOS 模拟器 `.app` 已上传为 artifact；GitHub artifact 设置为 7 天后过期。iOS 模拟器产物不能安装在 iPhone 上。
- 本地没有 Expo 登录、Android SDK、`adb` 或 Apple 开发者签名；真机 iOS IPA 尚未生成。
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

在 [构建运行页面](https://github.com/yanying77/LifeMuseum/actions/runs/46569819771) 的 Artifacts 区域下载开发版。GitHub API 返回的 artifact 包 SHA-256 如下；这是上传 artifact 包的摘要，不等同于包内 APK 或 `.app` 的单文件摘要。

| Artifact | GitHub ID | 大小 | Artifact 包 SHA-256 |
|---|---:|---:|---|
| `lifemuseum-android-development-debug` | 15450828093 | 100,514,890 bytes | `d162053f9365c3bdfbf09348a8494c89ab1c52f61a03bcda1b6ab01edc76e03b` |
| `lifemuseum-ios-simulator-development` | 15450038553 | 49,424,137 bytes | `4ef617fe98097f104c4bb37d4f7c23bd9ba066dcdea849b3e9df219ee2108d7d` |

下载后仍须分别在 Android 设备和 iOS 模拟器安装测试；iPhone 真机需 Apple 签名构建。

## 真机测试最低证据

| 平台 | Build URL/SHA | 设备/OS | Development Client | SQLCipher runtime | 加密/迁移/恢复 | Gate |
|---|---|---|---|---|---|---|
| iOS 模拟器 | Artifact 15450038553 已生成 | 未安装 | 编译成功，启动未验证 | 未验证 | 未验证 | NOT TESTED |
| iOS 真机 | 未生成 IPA | 未连接 | 未验证 | 未验证 | 未验证 | NOT TESTED |
| Android | Artifact 15450828093 已生成 | 未安装 | 编译成功，启动未验证 | 未验证 | 未验证 | NOT TESTED |

设备测试：参考父目录启动包 [SQLCipher 与 Web Spike 矩阵](../../../../LifeMuseum_Phase0_工程启动包_V1.0/10_SQLCipher与Web本地存储Spike方案.md)。
