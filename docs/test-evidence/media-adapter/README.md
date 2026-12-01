# Sprint 00｜Media adapter 骨架

- 契约：`packages/contracts/src/media.ts` 定义临时文件、最终文件、资产预留/激活和 `MediaBinding` 端口；遵循 Schema V0 的 `image/video/audio/document` 与五种当前 binding role。
- 用例：`packages/application/src/media.ts` 编排暂存与 SHA-256 校验、按 Museum + hash + 大小 + MIME 精确去重、文件提交和失败补偿。相同文件复用已有 `MediaAsset`，不生成第二份永久文件。
- 测试：自造字节流覆盖同内容去重、文件移动失败、数据库激活失败、无效摘要清理；`pnpm verify` 通过。

这是 **S00-11 的共享骨架**。Android/iOS 文件系统及 Web File/OPFS 适配器尚未实现；测试中的文件端口是内存替身，不构成平台原子移动或实际大文件流式哈希证据。正式适配器必须保证 `commit` 为同目录安全替换、`discard`/`removeCommitted` 可重复调用，并在启动 repair scan 中处理文件与数据库状态不一致。绑定端口尚未接入 UI。
