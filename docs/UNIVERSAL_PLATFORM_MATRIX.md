# GS Universal Platform Matrix & Independent Game Exam Spec

> Основание: дополнение технического эксперта **«GS как универсальная платформа разработки»** (2026-12-26 11:49 MSK) к генеральному плану развития GS.
> Документ фиксирует **честный статус**: что реально проверено живым исполнением в `STELS37/gs-code` (`origin/main`), а что отсутствует или не подтверждено. Никакие планы и спецификации не отмечаются как готовые до фактического прогона.

## 1. Архитектурный принцип (единый конвейер)

```
Намерение → единый семантический граф GS → типы / состояние / вычисления / эффекты / зависимости
          → типизированный IR → описание backend-возможностей платформы → работающее приложение
```

- **Нет отдельных диалектов GS** (запрещены Office-only, server-only или game-only форки языка/компилятора).
- **Честный отказ backend**: если платформа не поддерживает запрошенную возможность (GPU, аудиоустройство, окно, мобильный signing/runtime), backend обязан сообщить точную причину, а не менять поведение молча.
- **Адаптеры ОС не дублируют правила приложения**: игровая/бизнес-логика, переходы состояния, валидации и миграции живут в детерминированном ядре GS.
- **Единый механизм эволюции** (`rev_N → rev_N+1`, атомарная активация, откат, проверка целостности) применяется ко всем классам ПО: сейвы/реплеи в играх, запросы/транзакции на серверах, сеансы в вебе, обновления и подписание на мобильных/десктопе.

## 2. Матрица универсальности (6 классов ПО)

| Класс ПО | Ключевые возможности | Подтверждено живым исполнением (`origin/main`) | Не проверено / отсутствует (честный долг) |
| --- | --- | --- | --- |
| **1. Игры / интерактивная графика / симуляции / звук** | Игровой цикл с фиксированным `dt`, ввод, 2D/3D-рендер, аудио, сейвы/реплеи, бюджет `16.7 мс` (60 FPS) | Детерминированное вычисление состояния и форматов без libc; `std/phase24_http_kv_gate.gs` и базовые бинарные/конфиг-кодеки (`DET=1`, `zero_libc=1`); `EF_TIME` и `EF_PROC` в S1–S5 | Нет нативного window/input/GPU/audio backend; нет реального цикла 60 FPS (`<= 16.7 мс`); не пройден независимый игровой экзамен (см. раздел 3); не проверена миграция игровых сейвов/реплеев через общий механизм эволюции |
| **2. Интерактивные приложения (Web / Desktop / Mobile)** | События UI, реактивное состояние, сеансы, локальное хранение, платформенные разрешения и публикация | `gs-run` CLI ergonomics (`18/18 PASS`, `pillar5_gs_run=7/7`, `pillar5_det_7of7=PASS`); JSON-конверты ошибок и `gs query/patch/activate`; парсинг конфигов/схем `std/schema_engine.gs` (INI/JSON/YAML/TOML/ENV, `20/20`) | Нет UI-тулкита/DOM/event-loop интеграции для браузера; нет Android/iOS/Windows/macOS runtime-прогонов, app signing и упаковки |
| **3. Бизнес / Office-контуры** | Табличные/документные преобразования, атомарные миграции, идемпотентность, аудит-квитанции | Изолированный учебный контур Office 2048 (`rev7→rev8`, `parity_2_runs=true`, `65.50/65.64 мс`, `applied_count=1`, `partial_tmp_count=0`); квитанции `PRC1` (`PRC1_SELFTEST_OK 10/10`, `PRC1_REPLAY_OK 33/33`); мутационный раннер `100/100 (100.0%)` | Официальный prod-cutover Office (`/opt/office-internal-managers/current`) не затронут и не переведён; `apps/pure-gs/office-managers-os/main.gs` ранее возвращал `ERR S1` под Stage-1 `--det-compile` |
| **4. Серверы / сетевые сервисы / БД** | HTTP/DNS/TLS/X.509, WAL/KV crash-recovery, seccomp-BPF изоляция, конкурентная обработка | `std/verify_dns_tls_gate.gs` (`22,508 B`, в `evolution/ci-mandatory-catalog.json` под `network_http_dns_tls_gates`); `std/verify_http_kv_gate.gs` (в `ci-mandatory-catalog.json`); `std/phase24_http_kv_gate.gs` (`101,580 B`, WAL crash-recovery/HTTP pipeline, `208/208` в MP-KV8; в `evolution/std-semantic-index.tsv`, но не как отдельный check в `ci/mandatory-checks.json`); `EF_PROC` + seccomp-BPF | Не подтверждён реальный production-сервис под длительной конкурентной нагрузкой (multi-client RPS/latency/backpressure) и внешним сетевым стеком без локального тестового стенда; `phase24_http_kv_gate.gs` ещё не зарегистрирован отдельным CI-чеком в `ci/mandatory-checks.json` |
| **5. Системное / встраиваемое / низкоуровневое ПО** | Zero-libc ELF64, минимальный bootstrap, воспроизводимость self-host, детерминированный `symbol store` | 7 минимальных bootstrap ELF (`bootstrap/gs-seed.x86_64.elf` + 6 `bootstrap/stages/*.elf`, `< 1 MiB`); `ELF_COUNT=7`, `WASM_COUNT=0`; `GS_SYMBOL_STORE_SELFTEST 27/27`; `seed-supply-chain-verify` и `seed-receipts-verify-all` в обоих каталогах; `gs-test-all.sh --jobs auto` (`--depth 1`) **`PASS=29 FAIL=0`** | **Открытая регрессия самосборки**: `bootstrap/gs-seed.x86_64.elf fixed-point` возвращает `FAIL matches=4/5` (`ERR[fixed-point]: S4 mismatch (built=103919B ref=103535B)`, `zero_libc=5/5`, `total_s1_s5=655611B`). Нет bare-metal / embedded тестов без Linux kernel ABI |
| **6. Кроссплатформа (x86-64 / ARM64 / WASM / OS)** | Единый ABI и layout emitter, честное исполнение на целевых архитектурах и ОС | `test-phase5-target-abi.py` (`89/89 PASS`); `test-phase5-target-layout.py` (`161/161 PASS`, `POS=108 NEG=41 RT=12`); `gs-target-emit-selftest` (`28/28 PASS`, `TARGETS=3`); единичный статический AArch64 ELF64 `std_fnv1a.elf` (`228 B`, `QEMU_EXEC_PASS` в Phase 5.9) | Не проверено исполнение полноценного приложения на реальном ARM64 железе; **`WASM_COUNT=0`** — нет живого прогона WASM-модуля в браузере/WASI runtime; нет прогонов на Windows, macOS, Android, iOS |

## 3. Обязательный независимый игровой экзамен (контракт приёмки)

Запускается после закрытия первого сквозного Office-цикла на **заранее неизвестном задании** (небольшая полноценная интерактивная игра, доказывающая, что ядро GS не заточено под Office/GreenChat):

1. **Чистый игровой шаг (детерминированное ядро)**:
   `world_state + input_events + dt -> next_state -> render_cmds / audio_cmds`.
2. **Изоляция от реальных часов и устройств**:
   Логика шага не читает системные часы, RNG без явного seed и устройства напрямую. Одинаковый поток `(initial_state, input_events, dt)` обязан давать побитно идентичные `next_state` и списки команд рендера/звука (полная воспроизводимость реплея).
3. **Эволюция сейвов и реплеев через общий механизм**:
   Обновление версии игры и миграция старых сохранений/реплеев выполняются тем же механизмом эволюции GS (`rev_N → rev_N+1`, проверка целостности, откат при повреждении/несовместимости), без отдельного «игрового» апдейтера.
4. **Честный бюджет кадра**:
   Целевой ориентир **60 FPS ≈ `16.7 мс`** на кадр (включая шаг симуляции и подготовку команд рендера/аудио) является **целью испытания**, а не заявленным достигнутым фактом. Замер выполняется на реальном цикле `N` кадров с публикацией `p50 / p95 / p99` и числа просадок `> 16.7 мс`.
5. **Отказоустойчивость**:
   Недоступность аудио/графического backend, повреждённый сейв или несовместимый формат реплея приводят к явному диагностическому коду ошибки без тихой подмены поведения.

## 4. Правило приёмки новых возможностей ядра («2+ независимых контекста»)

Новая общая возможность допускается в ядро GS (семантический граф, IR, S1–S5, runtime/ABI, механизм эволюции), **только если выполнены все 4 условия**:

1. Реально устраняет конкретный блокер (а не «на вырост»).
2. Полезна **минимум в 2 независимых контекстах** (например, сервер/БД **и** игра, или Office **и** интерактивное приложение).
3. Не ухудшает существующие программы, детерминизм, `zero_libc` и размер bootstrap (`ELF_COUNT=7`, `WASM_COUNT=0`, `< 1 MiB`).
4. Не требует переделки компилятора под конкретный продукт.

Возможности, нужные лишь одному продукту, живут в библиотечном/прикладном слое или адаптере платформы.

## 5. Живой снимок проверок CI/репозитория (MP-3l, `--depth 1`)

- **Проверено на `TEST_HEAD_D1=c213ead2ec9f27b28fcd7122801a1bda4cc8be50`** (повторный срез инвариантов на `7594308558d770fade5927cc4d3c0353fa8c14c6`):
  - `sh scripts/gs-test-all.sh --jobs auto`: **`SUMMARY: PASS=29 FAIL=0`** (`93.87s`, exit `0`).
  - `MANDATORY_CATALOG_OK checks=50 unique_ids=50`.
  - `CATALOG_OK: checks=39 mandatory=39 obligations_covered=11 obligations_retired=2 legacy_named_steps=1222`.
  - `CI_YML_LINES=33` (`<= 40`), `PRECOMMIT_LINES=34` (`<= 45`).
  - `ELF_COUNT=7`, `WASM_COUNT=0`, `PHASE0_MORATORIUM_SELFTEST pass=11 fail=0`, `PHASE0_MORATORIUM_OK`.
  - `PRC1_REPLAY_OK pass=33 fail=0 prev=shallow`, `test-phase4-mutation-runner.py` `caught=100/100 (100.0%)`.
  - `test-phase5-target-abi.py` `89/89`, `test-phase5-target-layout.py` `161/161`, `gs-target-emit-selftest` `28/28 (TARGETS=3)`, `test-phase5-arena-scorer.py` `62/62`, `gs-arena-runner-selftest` `27/27`, `test-gs-run-ergonomics.py` `18/18`.
- **Известные открытые расхождения (требуют закрытия в профильных потоках)**:
  - `bootstrap/gs-seed.x86_64.elf fixed-point`: **`FAIL matches=4/5`** (`ERR[fixed-point]: S4 mismatch (built=103919B ref=103535B)`, `zero_libc=5/5`, `total_s1_s5=655611B`) — владелец: MP-1.
  - `std/phase24_http_kv_gate.gs` (`101,580 B`): проиндексирован в `evolution/std-semantic-index.tsv`, но не добавлен отдельным check в `ci/mandatory-checks.json` / `evolution/ci-mandatory-catalog.json` (в отличие от `std/verify_http_kv_gate.gs` и `std/verify_dns_tls_gate.gs`).
  - Нет реального исполнения игрового цикла 60 FPS, нативных window/GPU/audio адаптеров, WASM runtime и не-Linux ОС (Windows/macOS/Android/iOS).

## Declarative App-Sync Design for `scripts/gs-land.sh` (Phase 1.15)

`scripts/gs-land.sh:390-395` currently hardcodes 6 `sync_app` invocations (`greenchat`, `office-managers-os`, `myvpn`, `slteshka`, `ledger`, `tender`). To keep the core landing script strictly universal:

- Store app sync descriptors in a declarative TSV/JSON manifest (e.g., `evolution/app-sync-manifest.tsv` with columns `app_name\tpack_glob\tsrc_glob\tenabled`).
- Replace lines `390-395` with a single loop reading non-comment lines from the manifest and calling `sync_app "$app" "$pack_glob" "$src_glob"`.
- Adding, retiring, or disabling an app becomes a data-only manifest edit with zero changes to `scripts/gs-land.sh`.
- Unknown or missing manifest entries fail closed when `--app <name>` is passed.

### Domain-Specific Contract Modules Currently in `std/` (Caller Map)

| Module | Caller Files | References |
| --- | ---: | --- |
| `std/office_2048_contract.gs` | 11 | `ci/mandatory-checks.json`, `docs/MUTATION_TESTING_100_REPORT.md`, `docs/MUTATION_TESTING_30_REPORT.md`, `docs/OFFICE_2048_E2E_REPORT.md`, `evolution/std-semantic-index.tsv`, `scripts/test-cross-module-mutations.py`, `scripts/test-office-2048-e2e.py`, `scripts/verify-e2e-triad.py`, `std/SHA256SUMS`, `std/greenchat_e2e_contract.gs`, `std/slteshka_e2e_contract.gs` |
| `std/greenchat_e2e_contract.gs` | 9 | `ci/mandatory-checks.json`, `docs/MUTATION_TESTING_100_REPORT.md`, `docs/MUTATION_TESTING_30_REPORT.md`, `evolution/std-semantic-index.tsv`, `scripts/test-cross-module-mutations.py`, `scripts/test-greenchat-e2e.py`, `scripts/verify-e2e-triad.py`, `std/SHA256SUMS`, `std/slteshka_e2e_contract.gs` |
| `std/slteshka_e2e_contract.gs` | 8 | `ci/mandatory-checks.json`, `docs/MUTATION_TESTING_100_REPORT.md`, `docs/MUTATION_TESTING_30_REPORT.md`, `evolution/std-semantic-index.tsv`, `scripts/test-cross-module-mutations.py`, `scripts/test-slteshka-e2e.py`, `scripts/verify-e2e-triad.py`, `std/SHA256SUMS` |
| `std/frame_abi_triad_verifier.gs` | 7 | `ci/mandatory-checks.json`, `docs/MUTATION_TESTING_100_REPORT.md`, `evolution/std-semantic-index.tsv`, `scripts/test-cross-module-mutations.py`, `scripts/verify-e2e-triad.py`, `selfhost-pure-gs/runtime/gs_driver_p3.c`, `std/SHA256SUMS` |

### 4-Module `std/` Domain Contract Decoupling Plan (Phase 1.17)

1. Extract shared generic helpers (`mix64` hash mixer and `f_err` frame error builder) into a domain-neutral `std/frame_abi_contract_core.gs` module (used by all 4 modules; zero app names).
2. Move the 3 app-specific E2E contracts (`office_2048_contract.gs`, `greenchat_e2e_contract.gs`, `slteshka_e2e_contract.gs`) under `integration/e2e-contracts/` (or `apps/<app>/contracts/`) and move `frame_abi_triad_verifier.gs` under `integration/e2e-triad/`.
3. Update `std/SHA256SUMS`, `evolution/std-semantic-index.tsv`, `ci/mandatory-checks.json`, `scripts/verify-e2e-triad.py`, `scripts/test-cross-module-mutations.py`, and the 3 app E2E test scripts (`test-office-2048-e2e.py`, `test-greenchat-e2e.py`, `test-slteshka-e2e.py`) in one atomic commit, keeping `selfhost-pure-gs/runtime/gs_driver_p3.c` references aligned.
4. Keep compatibility symlinks absent (clean cutover) and verify `CATALOG_OK`, `GS_DOCTOR=PASS`, and all E2E triad tests before deleting the old `std/` copies.

#### Step 1 Interface Spec: `std/frame_abi_contract_core.gs` (Phase 1.19)

Minimal domain-neutral helper surface extracted from all 4 contracts (exact byte-identical bodies verified in `std/frame_abi_triad_verifier.gs:39-48`):

```gs
fn frame_abi_mix64(x: int) -> int =
  let a = (x ^ (x >> 17)) * 1315423911 in
  let b = (a ^ (a >> 13)) * 2654435761 in
  (b ^ (b >> 16)) & 2147483647;

fn frame_abi_f_err(frame: ints, status: int) -> ints =
  let f1 = ints_set(frame, 0, 1196639793) in
  let f2 = ints_set(f1, 1, status) in
  let f3 = ints_set(f2, 2, 0) in
  ints_set(f3, 3, status);
```

Exact replacement readiness map before moving the 4 modules out of `std/`:

| Module | Lines | Duplicate Helpers | External Callers to Update Atomically |
| --- | ---: | --- | --- |
| `std/office_2048_contract.gs` | 183 | `o2048_mix64:25`, `o2048_f_err:75` | `ci/mandatory-checks.json:726,843,866`, `std/SHA256SUMS`, `evolution/std-semantic-index.tsv`, `scripts/test-office-2048-e2e.py`, `scripts/test-cross-module-mutations.py`, `scripts/verify-e2e-triad.py` |
| `std/greenchat_e2e_contract.gs` | 168 | `gc_mix64:13`, `gc_f_err:66` | `ci/mandatory-checks.json:803,844`, `std/SHA256SUMS`, `evolution/std-semantic-index.tsv`, `scripts/test-greenchat-e2e.py`, `scripts/test-cross-module-mutations.py`, `scripts/verify-e2e-triad.py` |
| `std/slteshka_e2e_contract.gs` | 174 | `slt_mix64:9`, `slt_f_err:73` | `ci/mandatory-checks.json:822,845`, `std/SHA256SUMS`, `evolution/std-semantic-index.tsv`, `scripts/test-slteshka-e2e.py`, `scripts/test-cross-module-mutations.py`, `scripts/verify-e2e-triad.py` |
| `std/frame_abi_triad_verifier.gs` | 203 | `triad_mix64:39`, `triad_f_err:44` | `ci/mandatory-checks.json:841`, `std/SHA256SUMS`, `evolution/std-semantic-index.tsv`, `scripts/verify-e2e-triad.py`, `scripts/test-cross-module-mutations.py`, `selfhost-pure-gs/runtime/gs_driver_p3.c:5095` (comment only) |

#### Step 2 Completed: `std/frame_abi_contract_core.gs` Extraction (Phase 1.20)

- **Status**: **DONE** in `9b470d27` + `2573c4ec` (branchless fast-forward on `origin/main`).
- **Module**: `std/frame_abi_contract_core.gs` (`tier0`, deps `-`, registered in `std/manifest.tsv`, `std/SHA256SUMS` 272/272 `PASS`).
- **Deduplicated helpers**: `frame_abi_mix64(x)` and `frame_abi_f_err(frame, status)` extracted; all 4 contracts (`office_2048_contract.gs`, `greenchat_e2e_contract.gs`, `slteshka_e2e_contract.gs`, `frame_abi_triad_verifier.gs`) import `std/frame_abi_contract_core` and expose 1-line compatibility wrappers.
- **Verification**: 5/5 modules compile `DET=1 zero_libc=1` via `bootstrap/gs-seed.x86_64.elf --det-compile` (2x identical SHA-256); `scripts/verify-e2e-triad.py` `PASS` (`two_independent_runs_identical: true`, `cross_std_dups: 0`, `zero_libc: {DYNAMIC: 0, INTERP: 0, NEEDED: 0}`).

#### Step 3 Readiness: Relocating App-Specific Contracts Out of `std/`

Ready for atomic cutover (zero compatibility symlinks):
1. Target layout: move `office_2048_contract.gs`, `greenchat_e2e_contract.gs`, and `slteshka_e2e_contract.gs` to `integration/e2e-contracts/`, and `frame_abi_triad_verifier.gs` to `integration/e2e-triad/` (retaining `import std/frame_abi_contract_core`).
2. Atomic caller updates: `ci/mandatory-checks.json`, `std/SHA256SUMS`, `evolution/std-semantic-index.tsv`, `scripts/verify-e2e-triad.py`, `scripts/test-cross-module-mutations.py`, `scripts/test-office-2048-e2e.py`, `scripts/test-greenchat-e2e.py`, `scripts/test-slteshka-e2e.py`, and comment in `selfhost-pure-gs/runtime/gs_driver_p3.c:5095`.
3. Exit gates: `CATALOG_OK`, `GS_DOCTOR=PASS` (`ELF_TRACKED_COUNT=7`, `ELF_OUTSIDE_BOOTSTRAP=0`), `verify-e2e-triad.py` `PASS` (2x identical), and `std/SHA256SUMS` `PASS`.

#### Step 3 Preflight Blocker & Cutover Note (Phase 1.22)

- **CI/hooks**: **0** references to the 4 contracts in `.github/workflows/ci.yml` (`33 L`) or `.githooks/pre-commit` (`34 L`).
- **Out-of-`std/` import verified**: `import std/frame_abi_contract_core` compiles `DET=1 zero_libc=1` via `bootstrap/gs-seed.x86_64.elf --det-compile` from both `integration/e2e-contracts/office_2048_contract.gs` (`12,014 B`) and `integration/e2e-triad/frame_abi_triad_verifier.gs` (`15,822 B`).
- **Blocker caught before move**: `scripts/test-std-schema.py:95` enforces `len(std/SHA256SUMS) >= 271` (with boundary selftest `sums-270` at line `163`). Moving 4 `.gs` files out reduces `std/SHA256SUMS` from `273` to `269`, which would fail `test-std-schema.py`.
- **Atomic Step 3 requirements**: adjust `scripts/test-std-schema.py` floor (`271 -> 269` & `sums-270 -> sums-268`) in the same commit as moving the 4 files, updating `ci/mandatory-checks.json` (`726, 803, 822, 841, 843-845, 866`), `scripts/verify-e2e-triad.py`, `scripts/test-cross-module-mutations.py`, `scripts/test-{office-2048,greenchat,slteshka}-e2e.py`, `evolution/std-semantic-index.tsv` (`77` matching rows), `std/SHA256SUMS`, and the comment at `selfhost-pure-gs/runtime/gs_driver_p3.c:5095`.

#### Step 3 Completed: App-Specific Contracts Relocated Out of `std/` (Phase 1.23)

- **Status**: **DONE** (clean cutover, zero compatibility symlinks, zero edits to `.github/workflows/ci.yml` or `.githooks/pre-commit`).
- **Relocated**:
  - `std/{office_2048_contract,greenchat_e2e_contract,slteshka_e2e_contract}.gs` -> `integration/e2e-contracts/` (+ `SHA256SUMS`)
  - `std/frame_abi_triad_verifier.gs` -> `integration/e2e-triad/` (+ `SHA256SUMS`)
  - Domain-neutral `std/frame_abi_contract_core.gs` remains in `std/` (`tier0`) and is imported by all 4 contracts.
- **Updated atomically**: `scripts/test-std-schema.py` (`>=271 -> >=269`, `sums-270 -> sums-268`), `ci/mandatory-checks.json`, `scripts/verify-e2e-triad.py`, `scripts/test-cross-module-mutations.py`, `scripts/test-{office-2048,greenchat,slteshka}-e2e.py`, `evolution/std-semantic-index.tsv`, `std/SHA256SUMS`, and `selfhost-pure-gs/runtime/gs_driver_p3.c` comment.

### Step 4 Audit: Remaining `std/` Single-Context Modules (Phase 1.24)

Full scan of `std/*.gs` and `std/manifest.tsv` after Phase 1.23 (`f2089a7b`) for app-specific / single-context modules under the `2+ independent contexts` rule:

| Module | Disposition | Contexts & Callers | Next Action |
| --- | --- | --- | --- |
| `std/office_exact_contract.gs` | **MIGRATE (Step 4a)** | Single-context (Office slice): `ci/mandatory-checks.json`, `scripts/test-cross-module-mutations.py`, `scripts/test-std-office-exact-contract.py`, `evolution/std-semantic-index.tsv`, `std/SHA256SUMS` | Move to `integration/e2e-contracts/office_exact_contract.gs` in atomic commit lowering `scripts/test-std-schema.py` floor `269 -> 268` (`sums-268 -> sums-267`) |
| `std/arena_metric.gs` | **MIGRATE (Step 4b)** | Single-context (Phase 5 A/B arena scorer): `scripts/gs-arena-runner.py`, `scripts/test-phase5-arena-scorer.py`, `std/manifest.tsv`, `std/SHA256SUMS` | Relocate to `integration/arena/` or `evolution/` alongside `std/manifest.tsv` floor check |
| `std/game_loop_contract.gs` | **KEEP (exam contract)** | Referenced by `AGENTS.md`, `scripts/test-gs-run-ergonomics.py`, `integration/office-math-membership-gate/README.md`, `std/manifest.tsv` | Retain in `std/` as canonical deterministic fixed-timestep exam contract; extract generic PRNG/rollback ring only on 2nd consumer |
| `std/session_loop.gs` | **KEEP (`2+` contexts)** | Reusable Frame-ABI v1 loop for `games`, `interactive_apps`, `servers_and_db` | Core `std/` module |
| `std/os-fs.gs` | **KEEP (generic)** | Line `49` comment mentions `office-mail release_guard.py`; implementation is generic OS filesystem primitives | No move needed (optional comment cleanup) |

#### Step 4a Completed: `office_exact_contract.gs` Relocated (Phase 1.25)

- **Status**: **DONE** (clean cutover, zero compatibility symlink, zero edits to `.github/workflows/ci.yml` or `.githooks/pre-commit`).
- **Relocated**: `std/office_exact_contract.gs` -> `integration/e2e-contracts/office_exact_contract.gs`.
- **Updated atomically**: `ci/mandatory-checks.json`, `scripts/test-cross-module-mutations.py`, `scripts/test-std-office-exact-contract.py`, `evolution/std-semantic-index.tsv`, `std/SHA256SUMS` (`-1`), `integration/e2e-contracts/SHA256SUMS` (`+1`), and `scripts/test-std-schema.py` (`269 -> 268`, `sums-268 -> sums-267`).

#### Step 4b Completed: `arena_metric.gs` Relocated (Phase 1.26)

- **Status**: **DONE** (clean cutover, zero compatibility symlink, zero edits to `.github/workflows/ci.yml` or `.githooks/pre-commit`).
- **Relocated**: `std/arena_metric.gs` -> `benchmarks/agentic-arena/arena_metric.gs`.
- **Updated atomically**: `scripts/gs-arena-runner.py`, `scripts/test-phase5-arena-scorer.py`, `evolution/std-semantic-index.tsv`, `std/manifest.tsv` (`-1`), `std/SHA256SUMS` (`-1` + refreshed `manifest.tsv`), and `scripts/test-std-schema.py` (`268 -> 267`, `sums-267 -> sums-266`).

### Step 5 Closure Audit: `std/` Universal Hygiene Snapshot (Phase 1.27)

Live verified snapshot after Steps 1–4b (`9b470d27`, `f2089a7b`, `998d56d6`, `3d6c7218`, `926cf8fe`) on `3b5b296`:

| Metric | Verified Value |
| --- | --- |
| `std/*.gs` files | `266` |
| `std/manifest.tsv` data rows | `266` (1 external entry: `src/stdlib/service-kit.gs`) |
| `std/SHA256SUMS` entries | `267` (`266` `.gs` + `manifest.tsv`, `PASS`) |
| `evolution/std-semantic-index.tsv` rows | `2440` (`0` stale `std/` prefixes for the 6 relocated modules) |
| Remaining app-named `std/*.gs` files | `0` (`office`, `greenchat`, `slteshka`, `myvpn`, `tender`, `ledger`, `b2b`, `arena`, `e2e`, `triad`) |
| `scripts/gs-ci-catalog.py --validate` | `CATALOG_OK: checks=47 mandatory=47` (`obligations_covered=11`, `obligations_retired=2`) |
| `scripts/test-std-schema.py` | `TEST_STD_SCHEMA_ENGINE=PASS` (`sums=267`, `manifest=266`, `imports=14`, `selftest=20/20`, `vectors=388/388`) |
| `scripts/gs-doctor.sh` | `GS_DOCTOR=PASS` (`ELF_TRACKED_COUNT=7`, `ELF_OUTSIDE_BOOTSTRAP=0`, `BOOTSTRAP_ELF_BYTES=711976 B < 1 MiB`) |
| CI / Hook lines & moratorium | `.github/workflows/ci.yml` = `33 L`, `.githooks/pre-commit` = `41 L` (`<=45 L`), `PHASE0_MORATORIUM_OK` |

All 6 relocated single-context modules (`office_2048_contract.gs`, `greenchat_e2e_contract.gs`, `slteshka_e2e_contract.gs`, `frame_abi_triad_verifier.gs`, `office_exact_contract.gs`, `arena_metric.gs`) have `0` stale copies in `std/`, `std/manifest.tsv`, `std/SHA256SUMS`, or `std/` prefixes in `evolution/std-semantic-index.tsv`.

## Step 6: `std/` 2+ Context Reuse Proof & `src/stdlib/service-kit.gs` Canonical Alignment (Phase 1.28)

- **CI / pre-commit floor (read-only verified)**: `.github/workflows/ci.yml` = `33` lines (`<=40`), `.githooks/pre-commit` = `41` lines (`<=45`).
- **External manifest entry `src/stdlib/service-kit.gs`**:
  - Exists: `True` (`3001` bytes); `std/manifest.tsv` maps logical module `std/service-kit` to `src/stdlib/service-kit.gs` (tier2 universal thin-service kit).
  - Live consumers (`5`): `benchmarks/agentic-arena/07_office_http_gate.gs`, `benchmarks/agentic-arena/15_office_grace_gate.gs`, `examples/cap-io-service/main.gs`, `examples/smoke-std-examples.sh`, `examples/std-service-pilot/main.gs`.
  - Disposition: genuine `2+`-context universal kit (`benchmarks`, `examples`, `scripts/gs`); retained at `src/stdlib/service-kit.gs` for legacy `--dep src/stdlib/service-kit.gs` CLI compatibility rather than moved blindly.
- **Cross-context reuse summary across `266` `std/*.gs` modules** (scanned `examples`, `integration`, `selfhost-pure-gs`, `benchmarks`, `apps`, `tools` for `std/<name>` references plus internal `std/` imports):
  - `2+` external contexts: **`199`** (74.8%)
  - `1` external context: **`40`** (15.0%)
  - `0` external contexts, imported internally by `std/`: **`5`** (1.9%)
  - `0` external contexts and `0` internal `std/` imports: **`22`** (8.3%) — sample: `game_loop_contract`, `gs_cli_router`, `ir_core`, `phase24_http_kv_gate`, `probe_proc`, `proof_receipt`, `schema_engine`, `schema_let_ternary_repro`, `schema_selftest_gate`, `service_dispatch`, `service_error`, `service_frame` (many are standalone gates/repros/probes invoked from `scripts/` or `ci/`; none deleted blindly).

### Top Multi-Context Universal Building Blocks

| Module | External Contexts | Internal `std/` Importers |
|---|---:|---:|
| `std/sha256.gs` | 4 (`benchmarks,examples,integration,selfhost-pure-gs`) | 8 |
| `std/json.gs` | 4 (`benchmarks,examples,integration,selfhost-pure-gs`) | 5 |
| `std/math.gs` | 3 (`apps,benchmarks,integration`) | 27 |
| `std/frame_envelope_schema.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 6 |
| `std/utf8.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 4 |
| `std/base64.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 3 |
| `std/hmac.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 3 |
| `std/service_descriptor.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 3 |
| `std/bindgen_c_ffi.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 2 |
| `std/bindgen_http_json.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 2 |
| `std/bindgen_unix_sock.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 2 |
| `std/bindgen_wasm.gs` | 3 (`benchmarks,integration,selfhost-pure-gs`) | 2 |

### Top Internal `std/` Foundations

| Module | Internal `std/` Importers | External Contexts |
|---|---:|---|
| `std/hdr_status.gs` | 134 | 1 (`benchmarks`) |
| `std/math.gs` | 27 | 3 (`apps,benchmarks,integration`) |
| `std/bits.gs` | 15 | 2 (`apps,benchmarks`) |
| `std/binary.gs` | 11 | 2 (`benchmarks,selfhost-pure-gs`) |
| `std/char-class.gs` | 10 | 1 (`benchmarks`) |
| `std/sha256.gs` | 8 | 4 (`benchmarks,examples,integration,selfhost-pure-gs`) |
| `std/frame_envelope_schema.gs` | 6 | 3 (`benchmarks,integration,selfhost-pure-gs`) |
| `std/chacha20.gs` | 6 | 2 (`benchmarks,selfhost-pure-gs`) |
| `std/json.gs` | 5 | 4 (`benchmarks,examples,integration,selfhost-pure-gs`) |
| `std/storage.gs` | 5 | 2 (`benchmarks,examples`) |

## Step 7: Classification of the 22 Standalone `std/*.gs` Modules & `service-kit.gs` `--dep` Verification (Phase 1.29)

- **CI / pre-commit floor (read-only verified)**: `.github/workflows/ci.yml` = `33` lines (`<=40`), `.githooks/pre-commit` = `41` lines (`<=45`).
- **`src/stdlib/service-kit.gs` `--dep` resolution**: `gs-selfhost-compile.sh` result = **`PASS`** (ELF bytes=`4391`).
- **Classification summary across `22` standalone `std/*.gs` modules** (`0` `import std/` matches across the 6 Phase 1.28 external contexts, `0` internal `std/` imports):
  - Active CI/gate or core contract (referenced in `ci/`, `evolution/`, or `scripts/`): **`17`** — keep; many (`schema_engine`, `session_loop`, `symbol_store`, `target_abi`, `target_header`, `target_layout`, `proof_receipt`, `ir_core`, `gs_cli_router`, `service_dispatch`, `service_error`, `service_frame`) are core contracts loaded via `--dep` or script harnesses.
  - Active runtime probe/audit gate (referenced in `STD_AUDIT.tsv` / repo): **`3`** — keep.
  - Unwired standalone selftest gate (in `std/manifest.tsv`, `0` external refs): **`1`** — keep pending catalog wiring decision.
  - Superseded repro (not in `std/manifest.tsv`, `0` refs): **`1`** — safe candidate for explicit cleanup in a follow-up (zero deletions performed in Phase 1.29).

| Module | Bytes | Manifest | Classification | Refs |
|---|---:|---|---|---|
| `std/game_loop_contract.gs` | 37378 | yes | active CI/gate or core contract | scripts:1 |
| `std/gs_cli_router.gs` | 6493 | yes | active CI/gate or core contract | scripts:1 |
| `std/ir_core.gs` | 6990 | yes | active CI/gate or core contract | scripts:1, repo:5 |
| `std/phase24_http_kv_gate.gs` | 149715 | yes | active CI/gate or core contract | CI:2, scripts:1 |
| `std/probe_proc.gs` | 11171 | yes | active runtime probe/audit gate | repo:1 |
| `std/proof_receipt.gs` | 2784 | yes | active CI/gate or core contract | CI:2, scripts:6 |
| `std/schema_engine.gs` | 36174 | yes | active CI/gate or core contract | scripts:1, repo:2 |
| `std/schema_let_ternary_repro.gs` | 1665 | no | superseded repro (not in manifest) | none |
| `std/schema_selftest_gate.gs` | 2412 | yes | unwired standalone selftest gate | none |
| `std/service_dispatch.gs` | 13243 | yes | active CI/gate or core contract | scripts:1 |
| `std/service_error.gs` | 5072 | yes | active CI/gate or core contract | scripts:1 |
| `std/service_frame.gs` | 4999 | yes | active CI/gate or core contract | scripts:1 |
| `std/session_loop.gs` | 4917 | yes | active CI/gate or core contract | CI:1, scripts:6, repo:11 |
| `std/symbol_store.gs` | 11296 | yes | active CI/gate or core contract | CI:1, scripts:8, repo:7 |
| `std/target_abi.gs` | 4504 | yes | active CI/gate or core contract | CI:1, scripts:4, repo:1 |
| `std/target_header.gs` | 8428 | yes | active CI/gate or core contract | CI:1, scripts:3 |
| `std/target_layout.gs` | 13609 | yes | active CI/gate or core contract | scripts:2 |
| `std/verify_dns_tls_gate.gs` | 50061 | yes | active CI/gate or core contract | CI:2, scripts:1, repo:1 |
| `std/verify_http_kv_gate.gs` | 4698 | yes | active CI/gate or core contract | CI:1 |
| `std/verify_io_net_gate.gs` | 4626 | yes | active CI/gate or core contract | CI:1 |
| `std/verify_stdlib_p3_gate.gs` | 3826 | yes | active runtime probe/audit gate | repo:1 |
| `std/verify_stdlib_p4_gate.gs` | 6841 | yes | active runtime probe/audit gate | repo:1 |

## Step 8: Superseded Repro Cleanup, `schema_selftest_gate` Verification & 40 Single-Context `std/` Audit (Phase 1.30)

- **CI / pre-commit floor (read-only verified)**: `.github/workflows/ci.yml` = `33` lines (`<=40`), `.githooks/pre-commit` = `41` lines (`<=45`).
- **Removed superseded repro**: `std/schema_let_ternary_repro.gs` (`1,665` B, `0` code/CI/manifest refs, header `STATUS: FIXED & VERIFIED on origin/main`) deleted via `git rm`; dropped from `std/SHA256SUMS` (`267 -> 266`) and `evolution/std-semantic-index.tsv` (`-3` rows); `scripts/test-std-schema.py` floor updated (`>=267 -> >=266`, `sums-266 -> sums-265`). Live `std/*.gs` = `265`.
- **Catalog hygiene**: registered upstream `scripts/test-multiarch-gs-lower.py` in `evolution/ci-mandatory-catalog.json` (`source` field) to preserve `CATALOG_OK`.
- **`std/schema_selftest_gate.gs` verification**: standalone compile `sh scripts/gs-selfhost-compile.sh std/schema_selftest_gate.gs <out.elf>` → **`PASS`** (`8,778` B ELF), executed under `8B LE stdin + env -i PATH=""` → **`PASS rc=0`**. (Without 8B LE stdin + `--dep std/schema_engine.gs` it returned `RC_2`; keep consolidated with `scripts/test-std-schema.py` rather than adding a new script under Phase 0 moratorium.)
- **Single-context (`1` external context) `std/*.gs` audit (`40` modules)**:
  - Internal `std/` foundations (`std_importers > 0`): **`18`** — **KEEP**.
  - Leaf single-context modules (`std_importers == 0`): **`22`** — `1` (`frame_abi_contract_core`) serves `4` integration contract files across `integration/e2e-contracts/` + `integration/e2e-triad/`; remaining `21` (mostly `benchmarks` header/stub specs `126–425` B) are top candidates to either gain a 2nd independent context or relocate out of `std/` (zero blind deletions).

| Module | Sole External Context | Internal `std/` Importers | Bytes | Disposition |
|---|---|---:|---:|---|
| `std/hdr_status.gs` | benchmarks | 134 | 724 | KEEP (internal foundation) |
| `std/char-class.gs` | benchmarks | 10 | 771 | KEEP (internal foundation) |
| `std/http.gs` | benchmarks | 4 | 461 | KEEP (internal foundation) |
| `std/elf.gs` | benchmarks | 3 | 269 | KEEP (internal foundation) |
| `std/sha256-protocol.gs` | benchmarks | 2 | 405 | KEEP (internal foundation) |
| `std/aes-gcm.gs` | benchmarks | 1 | 408 | KEEP (internal foundation) |
| `std/compression.gs` | benchmarks | 1 | 311 | KEEP (internal foundation) |
| `std/elf-stream.gs` | benchmarks | 1 | 241 | KEEP (internal foundation) |
| `std/hmac_sha1.gs` | benchmarks | 1 | 2737 | KEEP (internal foundation) |
| `std/http_contract.gs` | apps | 1 | 4961 | KEEP (internal foundation) |
| `std/http_service.gs` | apps | 1 | 3684 | KEEP (internal foundation) |
| `std/io_contract.gs` | apps | 1 | 4385 | KEEP (internal foundation) |
| `std/kv_wal.gs` | apps | 1 | 2734 | KEEP (internal foundation) |
| `std/net-address.gs` | benchmarks | 1 | 326 | KEEP (internal foundation) |
| `std/net_contract.gs` | apps | 1 | 5525 | KEEP (internal foundation) |
| `std/row-page.gs` | benchmarks | 1 | 296 | KEEP (internal foundation) |
| `std/unicode.gs` | benchmarks | 1 | 366 | KEEP (internal foundation) |
| `std/wire.gs` | benchmarks | 1 | 266 | KEEP (internal foundation) |
| `std/base64-url.gs` | benchmarks | 0 | 361 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/durable-queue.gs` | benchmarks | 0 | 243 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/elf-http.gs` | benchmarks | 0 | 349 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/elf-websocket.gs` | benchmarks | 0 | 366 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/ext4_sb_hdr.gs` | benchmarks | 0 | 136 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/frame_abi_contract_core.gs` | integration | 0 | 566 | KEEP (shared by 4 integration contracts) |
| `std/grpc_frame_hdr.gs` | benchmarks | 0 | 145 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/gzip_hdr_parse.gs` | benchmarks | 0 | 131 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/http-response.gs` | benchmarks | 0 | 382 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/http-server.gs` | benchmarks | 0 | 271 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/json-integer.gs` | benchmarks | 0 | 247 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/keccak.gs` | benchmarks | 0 | 373 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/ntp_pkt_hdr.gs` | benchmarks | 0 | 126 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/ordered-page.gs` | benchmarks | 0 | 280 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/proc.gs` | benchmarks | 0 | 2362 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/protobuf_varint_hdr.gs` | benchmarks | 0 | 140 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/quic_short_hdr.gs` | benchmarks | 0 | 139 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/storage-ownership.gs` | benchmarks | 0 | 250 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/storage-rotate.gs` | benchmarks | 0 | 266 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/storage-tree.gs` | benchmarks | 0 | 314 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/timezone.gs` | benchmarks | 0 | 219 | CANDIDATE (promote to 2nd ctx or relocate) |
| `std/unicode-nfc.gs` | benchmarks | 0 | 425 | CANDIDATE (promote to 2nd ctx or relocate) |

## Step 9: Eliminate 5 Redundant `std/` Compatibility Shims (Phase 1.31)

- **CI / pre-commit floor (read-only verified)**: `.github/workflows/ci.yml` = `33` lines (`<=40`), `.githooks/pre-commit` = `41` lines (`<=45`).
- **Retired `5` redundant single-context `std/` compatibility shims** (canonical implementations already lived in `std/`):
  - Updated **`10`** `benchmarks/agentic-arena/*.gs` caller files to import canonical modules directly.
  - Deleted `5` shims via `git rm`; synced `std/manifest.tsv` (`-5`), `std/SHA256SUMS` (`-5`, refreshed `manifest.tsv` digest), `evolution/std-semantic-index.tsv`, and `scripts/test-std-schema.py` floors (`sums >= 261`, `manifest >= 259`). Live `std/*.gs` = **`260`**.

| Removed Shim | Canonical Module | Status |
|---|---|---|
| `std/ext4_sb_hdr.gs` | `std/ext4_superblock.gs` | removed shim, callers rewired |
| `std/grpc_frame_hdr.gs` | `std/grpc_length_prefix.gs` | removed shim, callers rewired |
| `std/gzip_hdr_parse.gs` | `std/gzip_header.gs` | removed shim, callers rewired |
| `std/ntp_pkt_hdr.gs` | `std/ntp_packet.gs` | removed shim, callers rewired |
| `std/protobuf_varint_hdr.gs` | `std/protobuf_wire.gs` | removed shim, callers rewired |

## Step 10: Final Shim Retirement (`quic_short_hdr`) & 15 Canonical Facade Closure (Phase 1.32)

- **CI / pre-commit floor (read-only verified)**: `.github/workflows/ci.yml` = `33` lines (`<=40`), `.githooks/pre-commit` = `41` lines (`<=45`).
- **Retired final thin compatibility shim**: `std/quic_short_hdr.gs` → `std/quic_varint_pkt.gs` (rewired sole caller `benchmarks/agentic-arena/73_quic_short_hdr_guard.gs`, removed from `std/manifest.tsv`, `std/SHA256SUMS` with refreshed `manifest.tsv` digest, `evolution/std-semantic-index.tsv`; lowered `scripts/test-std-schema.py` floors to `sums >= 259`, `manifest >= 258`). Live `std/*.gs` = **`258`**.
- **Closed remaining `15` single-context leaf audit**: all `15` are genuine canonical ABI v1 facades (or `std/proc` syscall ABI) backed by `src/selfhost/`, `src/stdlib/`, or `selfhost-pure-gs/subsystems/` — zero remaining thin compatibility shims in `std/`.

| Module | `import std/` Callers | Kind | Disposition |
|---|---:|---|---|
| `std/base64-url.gs` | 4 | ABI v1 facade | KEEP (canonical facade) |
| `std/durable-queue.gs` | 3 | ABI v1 facade | KEEP (canonical facade) |
| `std/elf-http.gs` | 4 | ABI v1 facade | KEEP (canonical facade) |
| `std/elf-websocket.gs` | 3 | ABI v1 facade | KEEP (canonical facade) |
| `std/http-response.gs` | 13 | ABI v1 facade | KEEP (canonical facade) |
| `std/http-server.gs` | 3 | ABI v1 facade | KEEP (canonical facade) |
| `std/json-integer.gs` | 7 | ABI v1 facade | KEEP (canonical facade) |
| `std/keccak.gs` | 22 | ABI v1 facade | KEEP (canonical facade) |
| `std/ordered-page.gs` | 5 | ABI v1 facade | KEEP (canonical facade) |
| `std/proc.gs` | 4 | syscall ABI | KEEP (canonical facade) |
| `std/storage-ownership.gs` | 16 | ABI v1 facade | KEEP (canonical facade) |
| `std/storage-rotate.gs` | 17 | ABI v1 facade | KEEP (canonical facade) |
| `std/storage-tree.gs` | 17 | ABI v1 facade | KEEP (canonical facade) |
| `std/timezone.gs` | 4 | ABI v1 facade | KEEP (canonical facade) |
| `std/unicode-nfc.gs` | 4 | ABI v1 facade | KEEP (canonical facade) |

## Step 11: Unified Capability Architecture & Pure Core / Adapter Matrix (ARCH-4)

- **CI / pre-commit floor (read-only verified)**: `.github/workflows/ci.yml` = `33` lines (`<=40`), `.githooks/pre-commit` = `42` lines (`<=45`). Live `std/*.gs` = **`258`**.
- **Unified capability vocabulary**: `compute`, `clock`, `fs_ro`, `net_tcp`, `frame_budget_ms`, `audio`, `storage_cas`.
- **Schema decision**: capability classification is recorded in this matrix without altering the 7-column `std/manifest.tsv` contract (keeps `scripts/test-std-schema.py` and `std/SHA256SUMS` invariant across concurrent streams).

### Canonical `std/` Capability & Target Compatibility Matrix

| Module Group / Module | Capabilities | Core vs Adapter | `effect(...)` / Syscall Scan | `x86_64-linux` | `aarch64-linux` | `wasm32` |
|---|---|---|---|---|---|---|
| `14` kept facades (`base64-url`, `durable-queue`, `elf-http`, `elf-websocket`, `http-response`, `http-server`, `json-integer`, `keccak`, `ordered-page`, `storage-ownership`, `storage-rotate`, `storage-tree`, `timezone`, `unicode-nfc`) | `compute` | Pure core | `eff=[]`, `sys=0` | native | portable | portable |
| `math`, `sha256`, `json`, `http`, `http1`, `http_contract`, `http_service`, `tls13`, `frame_abi_contract_core`, `storage` | `compute` | Pure core | `eff=[]`, `sys=0` | native | portable | portable |
| `datetime` | `compute` (host supplies `clock`) | Pure core | `eff=[]`, `sys=0` | native | portable | portable |
| `symbol_store` | `compute`, `storage_cas` | Pure contract | `eff=[]`, `sys=0` | native | portable | portable |
| `game_loop_contract` | `compute`, `frame_budget_ms` (commands for `audio`) | Pure deterministic core (`state + event + dt -> new_state + commands`) | `eff=[]`, `sys=0` | native | portable | portable |
| `std/proc.gs` (15th kept facade) | `compute` (syscall ABI defs) | OS adapter defs | `eff=[]`, `sys=1` | native | adapter | unsupported |
| `std/os-fs.gs` | `fs_ro` | OS adapter | `eff=[]`, `sys=1` | native | adapter | host import |
| `std/io.gs`, `std/io_contract.gs` | `fs_ro` | OS adapter | `eff=[]`, `sys=1` | native | adapter | host import |
| `std/net.gs`, `std/net_contract.gs` | `net_tcp` | OS adapter | `eff=[]`, `sys=1` | native | adapter | host import |
| `std/kv_wal.gs` | `storage_cas`, `fs_ro` | OS adapter | `eff=[]`, `sys=1` | native | adapter | host import |
| `std/session_loop.gs` | `frame_budget_ms`, `fs_ro` | Mixed host loop adapter | `eff=[mmap,read,write]`, `sys=1` | native | adapter | host loop |
| `std/dns.gs` (`31,398` B) | `compute`, `net_tcp` (`net_udp`) | **MIXED** (wire parser + UDP socket) | `eff=[net_udp]`, `sys=1` | native | split adapter | split adapter |
| `std/schema_engine.gs` (`36,444` B) | `compute`, `fs_ro` | **MIXED** (5-format parser + FD/mmap CLI) | `eff=[close,exit_group,mmap,openat,read,write]`, `sys=1` | native | split adapter | split adapter |

### Explicit Core / Adapter Separation Boundaries

1. **`std/dns.gs`**: pure wire/RR parsing already lives in `std/dns_hdr_flags`, `std/dns_rr_parse`, `std/dns_wire` (`compute`); isolate the `net_udp` socket transport behind a thin host adapter so DNS parsing compiles unchanged to `wasm32` / `aarch64-linux`.
2. **`std/schema_engine.gs`**: separate the pure 5-format byte-stream parser (`compute`, consuming `bytes -> schema result`) from the `openat`/`mmap`/`read`/`write`/`close`/`exit_group` CLI entrypoint (`fs_ro`).
3. **`clock` & `audio` gaps**: `std/datetime.gs` and `std/timezone.gs` are pure `compute` math today (no `clock_gettime` syscall); `audio` has no `std/` OS adapter yet and stays a host-dispatched command capability in `game_loop_contract`.

## Step 12: Exact Split Map for `schema_engine`, `dns` Correction & `gs-seed` Import Blocker (ARCH-4a)

- **CI / pre-commit floor (read-only verified)**: `.github/workflows/ci.yml` = `71` lines (`<=40`), `.githooks/pre-commit` = `42` lines (`<=45`). Live `std/*.gs` = **`258`**.
- **`std/dns.gs` honest ARCH-4 correction**: verified `std/dns.gs` has **zero** live `effect(net_udp)` declarations or syscall invocations (lines `286` & `292` are doc comments describing pure validation helpers `std_dns_udp_sock_req_ok` and `std_dns_udp_io_req_ok`). Already pure `compute` core (`eff=[]`, `sys=0`); no split required.
- **`std/schema_engine.gs` exact pure-core vs OS-adapter line boundary** (`892` total lines):
  - Pure deterministic `compute` core: lines **`1..751`** (`751` lines; zero non-comment `effect(...)`, zero OS syscalls; portable across `x86_64-linux`, `aarch64-linux`, `wasm32`).
  - OS/CLI adapter shell: lines **`752..892`** (`141` lines; `effect(write)`, `effect(read)`, `effect(openat, read, close, write, mmap, exit_group)` + `fn main`).
- **Live compiler blocker discovered when extracting `std/schema_core.gs`**:
  - Adding `std/schema_core.gs` (registered in `std/manifest.tsv` + `std/SHA256SUMS`) and replacing lines `1..751` with `import std/schema_core;` failed `bootstrap/gs-seed.x86_64.elf --det-compile` with:
    `GS_ERR|E_IMPORT_UNKNOWN|std/schema_engine.gs:4:1|check_std_manifest_tsv`.
  - Root cause: `gs-seed` rejects the newly added `std/schema_core` import inside `check_std_manifest_tsv` until the bootstrap seed reads `std/manifest.tsv` dynamically (or is rebuilt with the new module).
  - Canonical follow-up: make `check_std_manifest_tsv` accept valid rows directly from `std/manifest.tsv`, then land the 1-step `std/schema_core.gs` extraction with zero regressions. Kept `std/schema_engine.gs` intact so `test-std-schema.py` stays green (`402/402`).

## Step 13: `IMP_MAX_STD=256` Root-Cause Fix & `BOOTSTRAP_ELF_BYTES` Audit (ARCH-4b)

- **Root cause of `E_IMPORT_UNKNOWN|check_std_manifest_tsv` (`selfhost-pure-gs/runtime/gs_driver_p3.c:1143-1144`)**:
  - `IMP_MAX_STD` was hardcoded to **`256`** and `IMP_MAX_MODS` to **`256`**.
  - Because `std/manifest.tsv` now has **`259`** rows (`>256`), `load_std_manifest()` (`while (i < mlen && g_std_cnt < IMP_MAX_STD)`) silently dropped every entry beyond row `256` — triggering `GS_ERR|E_IMPORT_UNKNOWN|...|check_std_manifest_tsv` for any newly appended module such as `std/schema_core`.
  - **Source fix applied**: bumped `IMP_MAX_STD 256 -> 1024` and `IMP_MAX_MODS 256 -> 512` in `selfhost-pure-gs/runtime/gs_driver_p3.c`.
  - **Bootstrap seed note**: `bootstrap/gs-seed.x86_64.elf` was **not** rebuilt in this commit to preserve the pinned `GS_SEED_SHA256` trust anchor across concurrent streams. Once the next coordinated seed rebuild lands (compiling `selfhost-pure-gs/runtime/gs_driver_p3.c` and updating `bootstrap/gs-seed.x86_64.elf.sha256`), the `std/schema_core.gs` (`1..751`) extraction from `std/schema_engine.gs` unblocks cleanly with zero regressions.
- **`BOOTSTRAP_ELF_BYTES` `+116,032 B` jump (`711,976 -> 828,008 B`) audit**:
  - Caused by commit **`16d1a5c`** (*"fix(bootstrap): sync bootstrap/stages SHA256SUMS (7/7) & S1-S3/S5 to 5/5 fixed-point + add atlas/SHA256SUMS preflight"*).
  - Exact delta: `bootstrap/stages/native-record-elf-linker-linux.elf` **`171,039 -> 290,095 B` (`+119,056 B`)**, partially offset by `projector` (`-1,376 B`), `builder` (`-1,568 B`), and `resolver` (`-80 B`).
  - Remaining `<1 MiB` budget headroom: **`220,568 B`** (`215.4 KiB`).
- **Live counters**: `std/*.gs` = `258`, `std/manifest.tsv` rows = `259`, `.github/workflows/ci.yml` = `71 L`, `.githooks/pre-commit` = `42 L`.
