# Sprint 00 Bootstrap Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce a real, installable pnpm Monorepo, deterministic CI and an Expo SDK 57 SQLCipher-enabled Development Build candidate for iOS and Android.

**Architecture:** Keep `F:/ProjectOfAll/记录人生` as the product-document workspace and create `lifemuseum/` as the actual Git repository. The Web/Mobile/API apps consume pure Domain, Contracts and semantic Design Tokens; their platform implementations remain separate. Building/installing native binaries is conditional on credentials and device tooling, while generation/validation of native projects is verifiable locally and in CI.

**Tech Stack:** Node 24 LTS, pnpm 10, TypeScript 6, Expo SDK 57 / React Native 0.86, Next.js 16.3.3, Fastify 5, GitHub Actions.

**Spec:** `../../../../LifeMuseum_Phase0_工程启动包_V1.0/README.md` and `../../../../LifeMuseum_Phase0_工程启动包_V1.0/07_Sprint_00任务清单.md`.

**Execution checkpoint (2026-09-15):** Repository, lockfile, shared packages, apps and CI are implemented; frozen offline installation, `pnpm verify`, `expo install --check` and Android prebuild pass locally. The Android debug APK job is prepared for a manual GitHub Actions run, but this new repository has no remote and no binary has been generated. iOS prebuild is prepared on macOS CI; an installable iOS IPA needs Apple signing. Native runtime encryption and backup/recovery gates remain untested. `expo-doctor` was not installed due registry timeouts; the Expo dependency gate uses built-in `expo install --check` instead.

## Global Constraints

- Do not change product specifications in the parent directory.
- No Expo Go SQLCipher claims: use `expo-sqlite` config plugin `useSQLCipher: true` and a Development Build.
- No account, cloud, social, AI or real third-party catalog in Sprint 00 bootstrap.
- No SQLCipher database key in source, environment, test fixtures or logs.
- Pin exact direct versions and a single `pnpm-lock.yaml`; CI uses frozen install.
- Any iOS on-device build requires a valid Apple signing path; do not silently publish or create cloud resources.

---

### Task 1: Repository, toolchain and structurally checked workspace

**Files:** Create `lifemuseum/package.json`, `pnpm-workspace.yaml`, `.node-version`, `.npmrc`, `.gitignore`, `scripts/check-workspace.mjs`, `scripts/check-workspace.test.mjs`, `README.md`.

**Interfaces:** `checkWorkspace(root: string): string[]` reports missing app/package directories, incorrect direct version ranges, unsafe public environment names and absent SQLCipher config.

- [ ] Write `check-workspace.test.mjs` using `node:test`; first assert failure from nonexistent `checkWorkspace`, run `node --test scripts/check-workspace.test.mjs` and observe missing module.
- [ ] Implement `checkWorkspace`, run the targeted test until green.
- [ ] Create root configs with exact versions verified against npm registry and Expo matrix. Run `pnpm install` and commit the generated lockfile.
- [ ] Run `pnpm install --frozen-lockfile`, `pnpm check:workspace`, `git status --short` and document actual toolchain versions.

### Task 2: Independently compilable shared packages and apps

**Files:** Create `packages/domain`, `packages/contracts`, `packages/design-tokens`, `apps/web`, `apps/api`, `apps/mobile` package manifests and minimum buildable source files.

**Interfaces:** `Museum` and `LocalStore` types without platform imports; token builder emits semantic CSS/TS exports; API `GET /health` responds with `{"status":"ok"}`.

- [ ] Write failing domain validation and Fastify inject tests before their source implementations; run targeted tests to confirm RED.
- [ ] Implement only minimum types, pure validation, health route and semantic token build script; run GREEN.
- [ ] Create minimal Next route and Expo Router home with shared semantic tokens. Run all package typechecks, tests and Web/API builds.

### Task 3: CI parity and security constraints

**Files:** Create `.github/workflows/ci.yml`, `scripts/check-env.mjs`, `docs/toolchain-snapshot.json`, `.env.example`, `apps/mobile/eas.json`, `apps/mobile/app.config.ts`.

**Interfaces:** `pnpm verify` executes workspace checks, unit tests, types, Web/API build and Expo config validation on Node 24.

- [ ] Write failing workspace checker fixture for a public variable containing a secret and a missing SQLCipher plugin; observe RED.
- [ ] Implement checker rules, observe GREEN; verify `pnpm verify` locally and `pnpm install --frozen-lockfile`.
- [ ] Inspect `git diff --check` and verify example env has no credential or database key.

### Task 4: First native Development Build candidates and honest gate

**Files:** Create `apps/mobile/src/platform/sqlcipher-capability.ts` with a pure capability validator/test, `docs/test-evidence/development-build/README.md`, native project outputs in ignored `ios/`/`android/` only if prebuild succeeds.

**Interfaces:** Native config must contain `expo-dev-client` and `expo-sqlite` plugin with `useSQLCipher: true`; `pnpm --filter @lifemuseum/mobile exec expo config --type prebuild --json` confirms it.

- [ ] Write failing capability-config test and observe RED; implement minimal validator and observe GREEN.
- [ ] Run `expo-doctor`, `expo config`, `expo prebuild --platform android` (and iOS prebuild if available); record diagnostic output.
- [ ] Check EAS auth, signing and SDK read-only. If credentials already exist and non-interactive build is safe, submit development Android/iOS builds; otherwise stop before creating an external EAS project and record exact missing prerequisites and commands.
- [ ] Test devices only if physically connected; record build URL, binary hash, installation and `PRAGMA cipher_version` separately. Do not mark native gate PASS based solely on prebuild.

### Task 5: Verification and handoff

**Files:** Modify `lifemuseum/README.md` and `docs/test-evidence/development-build/README.md` with actual status.

- [ ] Fresh full `pnpm verify`, `expo install --check`, `expo config`, `git diff --check`, frozen install; inspect each exit code.
- [ ] Read Sprint 00 backlog; explicitly separate bootstrap done from SQLCipher/Web storage Gate still pending.
- [ ] Report runnable repo paths and any credentials/device blocker with one concrete next action.
