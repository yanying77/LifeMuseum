# 真机连接与诊断准备

## Android（Windows USB）

1. 用支持数据传输的 USB 线连接手机和电脑；仅充电线无法调试。先解锁手机。
2. 打开“设置 → 关于手机”，找到“版本号/Build number”。连续点击约 7 次，输入锁屏密码后启用“开发者选项”。不同品牌的位置可能是“关于手机 → 软件信息 → 版本号”。
3. 返回设置，在“系统/更多设置 → 开发者选项”打开“USB 调试”。部分国产手机还会要求单独打开“USB 安装”或确认安全授权；只按手机系统提示操作。
4. 手机弹出“允许 USB 调试？”时，核对是自己的电脑，再点“允许”。无需把任何调试授权码发到对话中。
5. 电脑安装 Android Platform Tools 后执行 `adb devices`；列表中状态应为 `device`，若是 `unauthorized`，检查手机上的授权弹窗。接着可安装 GitHub Actions 的 development APK。

真机测试结束后可在手机“开发者选项”关闭 USB 调试，或撤销 USB 调试授权。Android 官方步骤：[配置开发者选项](https://developer.android.com/studio/debug/dev-options)。

## iPhone

Windows 不能运行 Xcode/iOS Simulator；GitHub 生成的无签名 iOS 模拟器 `.app` 不能安装在 iPhone。iPhone 真机需要 Apple 开发者签名的 Development Build，并将设备纳入签名配置。获得可安装包后，按系统提示在“设置 → 隐私与安全性 → 开发者模式”启用开发者模式并重启；此选项可能在设备配对或安装开发签名应用后才出现。参考 [Apple 开发者模式说明](https://developer.apple.com/documentation/xcode/enabling-developer-mode-on-a-device)。

请勿提供 Apple ID 密码、签名私钥或 SQLCipher 密钥。设备型号与系统版本可用于填写测试证据。
