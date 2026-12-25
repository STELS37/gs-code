# GS-Code `src/*.mjs` Pure-GS Staging Bundle (5/5)

Собрано на `de3` на стеке `GS_SELFHOST_GEN_DIR=/srv/projects/gs-code/selfhost-pure-gs/gen` (`env -i PATH=""`, `INTERP=0`, `DYNAMIC=0`, `DET=true`).

## Сводная таблица ядер

| Модуль (источник) | Бинарник (ELF64) | Размер | SHA-256 | ABI (`stdin`) | Паритет | Ускорение (50× vs Node.js) |
|---|---|---:|---|---|---|---|
| `native-machine-linux-publication.mjs` | `bin/gs_pub_verify_core.elf` | 3 300 B | `bda3fc80b866be3cac5b9069022fc28adaa585adddb2570fc3d93e1e334967d9` | `u64le 20` + 20×`i32le` → `i64le` | 12/12 | **15.27×** (136 vs 2077 ms) |
| `native-machine-linux-frontend-verify.mjs` | `bin/gs_frontend_verify_core.elf` | 4 900 B | `31a71ac6db6be4fce89cfaabe9bcf0b07426e43d7b06556b7eea6c81e15cd8f7` | `u64le 24` + 24×`i32le` → `i64le` | 22/22 | **27.52×** (60 vs 1651 ms) |
| `native-binary-store.mjs` | `bin/gs_binary_store_core.elf` | 7 140 B | `ab950dd19ba1128823e940f3006072f7b4aaecf9dddef91bd69c0f6a41d35d63` | `u64le 16` + 16×`i32le` → `i64le` | 27/27 | **39.88×** (41 vs 1635 ms) |
| `native-machine-feedback.mjs` | `bin/gs_machine_feedback_core.elf` | 9 380 B | `378bee117202c5c96abc8bac738b509ef3708e7df70c9bf38e373265ed791f63` | `u64le 16` + 16×`i32le` → `i64le` | 27/27 | **51.03×** (32 vs 1633 ms) |
| `native-deployment.mjs` | `bin/gs_native_deployment_core.elf` | 4 964 B | `c9e542dcc8b2071285700a9b54d75e17763f941309609bc9f5264ced5ab4539b` | `u64le 16` + 16×`i32le` → `i64le` | 27/27 | **34.45×** (82 vs 2825 ms) |

Суммарный размер 5 ELF64: **29 684 B**. Суммарный размер 5 `.gs`: **8 538 B**. Суммарный паритет: **115/115 PASS**.

## Оставшиеся I/O-зависимости вне pure-GS ядер
1. **`gs_pub_verify_core.elf`:** вычисление SHA-256 (`node:crypto`).
2. **`gs_frontend_verify_core.elf`:** SHA-256 дайджесты (`node:crypto`), побайтовый разбор опкодов x86-64/cBPF и `linuxFrontendPlan`.
3. **`gs_binary_store_core.elf`:** `node:fs` / `node:fs/promises`, `node:crypto` (SHA-256, HMAC, HKDF, AES-256-GCM, randomBytes/UUID, timingSafeEqual), `node:stream`, `node:http`, `native-journal.mjs`, `native-crypto.mjs`.
4. **`gs_machine_feedback_core.elf`:** `node:child_process` (`gcc`), `node:perf_hooks`, `node:fs`/`os`/`path` (`/proc/cpuinfo`), `snapshot.mjs`, декодер графов и 12 локальных `.mjs`.
5. **`gs_native_deployment_core.elf`:** `node:crypto` / `openssl` / `native-crypto.mjs` (Ed25519/ML-DSA-65), `node:child_process`, `node:fs`/`os`/`path`, 11 локальных `.mjs`.

## Посадка в `origin/main`
Пакет готов к прямой посадке после `linker_caps_stack101.patch`. Проверка без `awk`/`python`/`node`:
```sh
sh /tmp/gs-staging-src-bundle/verify_all_5.sh
```
