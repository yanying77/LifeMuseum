# Sprint 00｜Development Build 证据与阻断

## 当前阶段

- Expo SDK 57 的 `expo-sqlite` 配置启用 `useSQLCipher: true`，并包含 `expo-dev-client`。
- 配置校验：`pnpm check:native` 通过；Android prebuild 在 Windows 完成，`android/gradle.properties` 含 `expo.sqlite.useSQLCipher=true`；Android JS bundle 导出通过。
- [首次 push CI](https://github.com/yanying77/LifeMuseum/actions/runs/46569785114) 的 workspace 和 macOS iOS prebuild 均成功。
- [首次手动原生构建](https://github.com/yanying77/LifeMuseum/actions/runs/46569819771) 的四个任务均成功，Android APK 与无签名 iOS 模拟器 `.app` 已上传为 artifact；GitHub artifact 设置为 7 天后过期。iOS 模拟器产物不能安装在 iPhone 上。
- [包含 SQLCipher 诊断入口的手动构建](https://github.com/yanying77/LifeMuseum/actions/runs/46604722928) 的四个任务均成功，构建源码为 `ae0465c`。对应 APK 和 iOS 模拟器 `.app` 的 artifact 见下表；此处是构建成功，运行时验证另见下方。
- 本地没有 Expo 登录、Android SDK、`adb` 或 Apple 开发者签名；真机 iOS IPA 尚未生成。
- 曾尝试本地下载 Android 官方命令行工具，测试下载速率约 75 KB/s；完整包约 156 MB，耗时过长，已停止传输。忽略目录 `.toolchain/` 内留下未完成的缓存，不是可用 SDK。
- 真机 SQLCipher Gate 与备份恢复 Gate 仍为 `NOT TESTED`；Web Storage 在 Chromium/Firefox 做了部分实验，完整跨浏览器 Gate 为 `INCOMPLETE`。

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

新一轮构建的 artifact 包摘要（不是包内单个二进制的摘要）：

| Artifact | GitHub ID | 大小 | Artifact 包 SHA-256 |
|---|---:|---:|---|
| `lifemuseum-android-development-debug` | 15467200468 | 100,563,374 bytes | `6f7372269a9f2e37d1753c134607794ee98f6aa0da251f0aae58dbb8803f483c` |
| `lifemuseum-ios-simulator-development` | 15466263768 | 49,575,649 bytes | `d8343fd95a2349cfa6520ac6d74cefb6d98875fc9679b59b71c3c3179a5e3d1f` |

模拟器流程：[Android 首轮诊断](https://github.com/yanying77/LifeMuseum/actions/runs/46656440569) 发现重开后外键未启用；[修复后复测](https://github.com/yanying77/LifeMuseum/actions/runs/46657644499) 的重开读取和外键均通过，详见 [Android 实测证据](../storage-spike/2026-12-01-android-emulator.md)。[iOS 首次安装启动](https://github.com/yanying77/LifeMuseum/actions/runs/46609095409) 成功，但截图停在 Development Client 连接页。后续 [iOS Maestro UI 运行](https://github.com/yanying77/LifeMuseum/actions/runs/46653919006) 在 macOS runner 排队约 15 分钟后被平台取消，未开始测试。模拟器证据不能替代真机的安全存储、卸载重装、迁移和备份恢复矩阵。

仍须在 Android 真机和 iPhone 真机上运行；iPhone 需 Apple 签名构建。

## 真机测试最低证据

| 平台 | Build URL/SHA | 设备/OS | Development Client | SQLCipher runtime | 加密/迁移/恢复 | Gate |
|---|---|---|---|---|---|---|
| iOS 模拟器 | Artifact 15466263768 | GitHub macOS 模拟器 | 安装并启动 Development Client；JS 诊断未运行 | 未验证 | 未验证 | PARTIAL |
| iOS 真机 | 未生成 IPA | 未连接 | 未验证 | 未验证 | 未验证 | NOT TESTED |
| Android 模拟器 | Artifact 15467200468 | API 35 / Pixel 7 x86_64 | 首页、诊断页运行；重开读取通过 | 4.7.0 community | `756220e` 修复后外键已启用；迁移/恢复未验证 | PARTIAL |
| Android 真机 | 同上 APK 可安装 | 未连接 | 未验证 | 未验证 | 未验证 | NOT TESTED |

设备测试：参考父目录启动包 [SQLCipher 与 Web Spike 矩阵](../../../../LifeMuseum_Phase0_工程启动包_V1.0/10_SQLCipher与Web本地存储Spike方案.md)。
