# Zero-Node Brain Migration Plan (`src/*.mjs` → Pure-GS Zero-Libc)


## 0. Current Execution Status (`origin/main`)

| Wave / Milestone | Status | Commit SHA | Notes |
| --- | --- | --- | --- |
| Wave A — `gs-mcp-stdio.elf` (zero-libc MCP) | `DONE` | `d1600396` / `4da2d880` / `68d20235` | Freestanding ELF64 (`17,120 B`, v0.4.0 9 tools, `INTERP=0 DYN=0 NEEDED=0`, `GS_MCP_STDIO_ZERO_LIBC=PASS`) |
| Wave B — Visual zero-libc parity & archive | `DONE` | `fa0fd47a` | Archived `review/revise-native-visual.mjs`, added `scripts/verify-visual-zero-libc.sh` (`GS_VISUAL_ZERO_LIBC=PASS`) |
| Wave C — Retire 3 `.mjs` & native docs/symbol-store | `DONE` | `b09e8ac6` | Archived `build-native-tensor-cpu.mjs`, `benchmark-gs-multiregion-e2e.mjs`, `generate-docs.mjs`; `active_scripts_mjs=2`, `archived_scripts_mjs=118` |
| Wave D — Zero-node doctor & `src/generated` audit | `DONE` | `e04fe20d` | `scripts/gs-zero-node-doctor.sh` (`hot_node_calls=0`) wired into `scripts/gs-doctor.sh` |
| Pure-POSIX zero-node suite (`test-zero-node-all.sh`) | `DONE` | `10dbed0c` / `d606597b` | Unified zero-node runner (`10 -> 17` steps incl. `cap-bpf-apps`, `zero_node=1`) |
| `src/generated/*.mjs` Wave 1–3 Decouple (`88 -> 67`) | `DONE` | `37762254` / `43d9cc30` / `238b7a48` | Archived `21` non-runtime `*-linux.mjs` receipt files (`12 + 5 + 4`); `stdlib_targets_gate.c` has `0` active `generated/*-linux.mjs` receipt refs (`3` live `record-buffer` refs: `native-png.mjs`, `native-png-decode.mjs`, `native-raster-image.mjs`); remaining `67` are live bootstrap/runtime registry |
| Zero-Copy Frame ABI v1 (6/6 apps) | `DONE` | `a0a0b8dd` | Parity extended to `slteshka`, `tender`, `office-managers-os` (`6/6` `apps/pure-gs/*`, `120/120` vectors, `zero_libc=1 det=1`) |
| Selfhost S1 String Pool & S2/S5 Shrink | `DONE` | `f4027a5b` / `8b4f59c9` | `text_concat` arena 64 KiB (`-672 B` S1), S1 string pool 128 KiB, S2/S5 shrink (`-1,904 B`) |
| Capability I/O & Seccomp-BPF Standalone | `DONE` | `1efbfb24` / `d34fe94d` / `d606597b` | Standalone seccomp-BPF codegen from `manifest.json`, zero-libc BPF ELF runner (`9,680 B`), `scripts/gs run-sandboxed` (`commands=20`) |
| `std/*` Expansion & Apps Migration | `DONE` | `f925feb7` / `a1ee1ce9` / `12bbe369` / `17a32f08` | Real `import std/math`, `std/*` resolver, `std/policy-eval` & `std/bits`; `myvpn` `-320 B` ELF (`20` bit extractions) |
| Apps Template Dedup & Branch Folding | `DONE` | `ff80c906` / `e3f1d78d` | `ledger`/`slteshka` (`-39.8 KB` ELF), `tender`/`greenchat` (`-44.7 KB` ELF) |
| Legacy JS `compileNative` `import std/*` Strip | `DONE` | `9bf94db0` | Stripped `import std/*` directives before legacy `compileNative` in CLI, websocket backend, scram builder, and tests |
| Symbol Store & Frame ABI | `DONE` | `616c95a7` | Native zero-libc storage/symbol-store foundation |
| Incremental CAS + Capability I/O Runtime | `DONE` | `0178300d` / `8b368a3d` | Content-addressed S1–S5 CAS (`gs_sha256.elf`) + Capability I/O seccomp runtime |
| Agentic Arena Benchmark & Evolution Index | `DONE` | `e595dc4b` | `10/10` parity zero-libc vs Python 3 (`9.4x` speedup), `std-semantic-index.tsv` |
| Selfhost S1–S5 Size/Fixpoint Trim | `DONE` | `8d326712` | S1–S5 trimmed to `236,565 B` (`5/5` bit-exact fixpoint) |
| Remaining 2 `scripts/*.mjs` | `IN_PROGRESS` | — | Retained solely for legacy JS `test/*.test.mjs` harness |

Baseline: `origin/main` (`a1d6ade8`, immediately following release seal `13e588af`).
Scope: Complete migration map for retiring Node.js from GS Code's "brain" layer (`src/**/*.mjs`, `src/mcp-stdio.mjs`, semantic graph, WP-repair, Evolution Protocol, TS-migration) and the remaining `8` active `scripts/*.mjs` files, without colliding with parallel `tools/gs-native-authoring/`, `gs-query`/`gs-patch`, or `gs-incremental-build.sh`.

## 1. Exact Audit of `src/**/*.mjs` (`465` files, `138,770` LOC)

Directory distribution: `src/` (`355`), `src/generated/` (`88`), `src/adapters/` (`14`), `src/stdlib/` (`5`), `src/selfhost/` (`3`).

| Subsystem Cluster | Files | LOC | Dominant `node:*` Dependencies | Existing Pure-GS / Zero-Libc Coverage |
| --- | ---: | ---: | --- | --- |
| `compiler/verifier` | 242 | 77,626 | `node:crypto` (33), `node:fs` (31), `node:path` (22), `node:os` (11), `node:child_process` (9), `node:module` (7), `node:url` (5), `node:util` (4), `node:vm` (3), `node:perf_hooks` (3), `node:readline` (2), `node:v8` (1); optional `z3-solver` (1) | `selfhost-pure-gs/` (S1–S5 fixpoint, `zero_libc=5/5`), `integration/native-checkers-zero-libc/`, `integration/native-verify-suite-zero-libc/`, `integration/src-zero-ts-gate/`, `std/{sha256,elf,math,json,path,binary,compression,unicode,utf8,datetime,timezone}.gs` |
| `semantic-graph/symbol-store` | 105 | 34,381 | `node:fs` (22), `node:path` (19), `node:crypto` (12), `node:zlib` (7), `node:module` (6), `node:sqlite` (3), `node:perf_hooks` (2), `node:os` (2), `node:util` (2), `node:fs/promises` (1), `node:http` (1), `node:stream` (1) | `std/{storage,storage-ownership,storage-rotate,storage-tree,ordered-page,row-page,durable-queue,checksum,compression,postgres,scram}.gs`, `integration/native-storage-zero-libc/` |
| `mcp-stdio/agent-tools` | 53 | 14,194 | `node:fs` (21), `node:path` (12), `node:url` (4), `node:crypto` (4), `node:os` (3), `node:readline` (2), `node:perf_hooks` (1), `node:events` (1), `node:http` (1), `node:net` (1), `node:child_process` (1) | `std/{json,json-integer,json-query,http,http1,http-response,http-server,websocket,wire,utf8}.gs`, `integration/native-http*-zero-libc/`, `integration/native-json-zero-libc/`, `scripts/gs` (`commands=16`) |
| `visual/canvas` | 37 | 5,322 | `node:path` (1) — nearly pure compute | `std/{png,png-decode,raster-image,math}.gs`, `src/generated/native-{raster-image,raster-pixels,motion}.mjs` (already backed by GS kernels) |
| `diagnostics/repair` | 17 | 6,152 | `node:fs` (4), `node:os` (4), `node:path` (3), `node:perf_hooks` (3), `node:module` (1), `node:v8` (1), `node:child_process` (1), `node:crypto` (1) | `integration/native-checkers-zero-libc/`, `integration/native-subsystems-zero-libc/`, `scripts/gs-doctor.sh` |
| `legacy-bridge` | 11 | 1,095 | `node:path` (6), `node:fs` (4), `node:child_process` (1), `node:url` (1), `node:crypto` (1) | `integration/src-adapters-stdlib-zero-libc/`, `std/path.gs`, `std/sha256.gs` |
| **Total** | **465** | **138,770** | Zero required npm runtime dependencies (`package.json` `dependencies={}`) | `44` `std/*.gs` files (`45` manifest entries), `96` zero-libc benches, `48` sealed subsystems |

Key observation: `package.json` has zero runtime npm dependencies (`dependencies={}`, `devDependencies={}`); the only external import across all `465` files is the optional `z3-solver` reference in `compiler/verifier`.

## 2. Status of Remaining `8` Active `scripts/*.mjs` (`ARCHIVED_MJS=112`, `BENCH_LEFT=0`)

| Script | LOC | Category | Live Refs | Migration Disposition |
| --- | ---: | --- | --- | --- |
| `scripts/stdio-fixture.mjs` | 22 | `live_ref_keep` | `72` `test/`, `1` `scripts/` | **Dev/JS-test only.** Retire in Wave D when JS `test/*.test.mjs` harness is retired or replaced by pure-POSIX/GS test runner. |
| `scripts/bootstrap-native.mjs` | 177 | `live_ref_keep` | `2` `test/`, `package.json` | **Replaceable with POSIX/GS.** `scripts/gs build` + `selfhost-pure-gs/bin/` already perform zero-libc bootstrap; keep only until `package.json` and 2 admission tests switch. |
| `scripts/generate-docs.mjs` | 55 | `live_ref_keep` | `package.json`, `3` `scripts/`, `1` `other` | **Replaceable with pure-POSIX/GS.** Simple doc generator; migrate to pure-POSIX shell or GS CLI subcommand in Wave A/C. |
| `scripts/run-tests.mjs` | 16 | `live_ref_keep` | `1` `test/`, `package.json` | **Dev/JS-test only.** Thin `node:child_process` wrapper for `npm test`; stays only as long as legacy JS tests exist. |
| `scripts/benchmark-gs-multiregion-e2e.mjs` | 507 | `live_ref_keep` | `1` `test/` | **Dev/JS-test only.** Multi-region TCP/E2E harness using `node:net`; migrate to pure-GS `std/http-server.gs` + `std/net-address.gs` probe or archive with JS E2E test in Wave D. |
| `scripts/build-native-tensor-cpu.mjs` | 21 | `napi_addon_or_tensor` | `0` runtime (`README`/`docs/` only) | **Dev/N-API bridge only.** Compiles `node_api.h` shared addon via `cc -lm` for Node runtime; **not required** for pure-GS zero-libc runtime. Archive alongside `src/native-tensor-backend.mjs` when Node bridge is dropped. |
| `scripts/review-native-visual.mjs` | 141 | `unique_legacy` | `1` `scripts/`, `2` `other` | **Replaceable with pure-GS.** Backed by `std/png.gs`, `std/raster-image.gs`, `std/sha256.gs` in Wave B. |
| `scripts/revise-native-visual.mjs` | 108 | `unique_legacy` | `3` `other` | **Replaceable with pure-GS.** Migrate together with `review-native-visual.mjs` in Wave B. |

## 3. Staged Migration Plan (Wave A → Wave D)

### Wave A — `mcp-stdio/agent-tools` & `diagnostics/repair` (Low LOC, Highest Leverage)
- **Targets:** `src/mcp-stdio.mjs` + `52` agent/tool modules (`14,194` LOC), `17` diagnostics/repair modules (`6,152` LOC), `scripts/generate-docs.mjs` (`55` LOC).
- **Approach:** Build zero-libc ELF64 `gs-mcp-stdio` on top of `std/json.gs`, `std/json-integer.gs`, `std/utf8.gs`, and `scripts/gs` (`commands=16`). Expose structured WP-repair diagnostics as pure-GS JSON-RPC endpoints reusing `integration/native-checkers-zero-libc/`. Keep parallel `tools/gs-native-authoring/` and `gs-query`/`gs-patch` untouched.
- **Acceptance Criteria:**
  - `gs-mcp-stdio.elf` passes `readelf -d` zero-libc check and deterministic `sha256sum` across 2 builds.
  - Full stdio JSON-RPC parity test against `src/mcp-stdio.mjs` (initialize, tools/list, tools/call, error codes) passes `100%`.
  - `scripts/gs-doctor.sh` reports `GS_MCP_STDIO_ZERO_LIBC=PASS` and `GS_DOCTOR_GATE_RC=0`.

### Wave B — `visual/canvas` & `legacy-bridge` (Almost Pure Compute)
- **Targets:** `37` visual/canvas modules (`5,322` LOC, only `1` `node:path` import), `11` legacy-bridge modules (`1,095` LOC), `scripts/review-native-visual.mjs`, `scripts/revise-native-visual.mjs`.
- **Approach:** Re-export pure-GS `std/png.gs`, `std/png-decode.gs`, `std/raster-image.gs`, and existing `native-{raster-image,raster-pixels,motion}` kernels into standalone zero-libc ELF64 tools. Replace `src/adapters/*` and `src/selfhost/describe.mjs` with pure-POSIX/GS wrappers.
- **Acceptance Criteria:**
  - Bit-exact PNG/raster parity against Node output on fixture scenes (`SHA256SUMS` match).
  - `review-native-visual.mjs` and `revise-native-visual.mjs` moved to `scripts/legacy-archive/`.
  - `GS_VERIFY_ALL=PASS steps=7/7` and `GS_RELEASE_SEAL=PASS` green.

### Wave C — `semantic-graph/symbol-store` & Evolution Protocol
- **Targets:** `105` semantic-graph/symbol-store modules (`34,381` LOC), including Merkle snapshots, journal packing, persistent sequences, `node:sqlite` (`3` files), and Evolution Protocol catalog exchange.
- **Approach:** Consolidate onto `std/storage.gs`, `std/storage-tree.gs`, `std/storage-rotate.gs`, `std/ordered-page.gs`, `std/row-page.gs`, and `std/durable-queue.gs`. Replace `node:crypto` with `std/sha256.gs` and `node:zlib` with `std/compression.gs`. Migrate `scripts/bootstrap-native.mjs` callers to `scripts/gs build`.
- **Acceptance Criteria:**
  - Zero `node:sqlite` / `node:zlib` / `node:crypto` runtime dependencies in symbol-store and Evolution Protocol paths.
  - Snapshot/Merkle and durable-queue parity benchmarks match `integration/native-bench-zero-libc/` (`det=true`, `zero_libc=1`).
  - `scripts/bootstrap-native.mjs` archived (`ACTIVE_MJS<=4`).

### Wave D — `compiler/verifier` Full Selfhost Closure & Node Retirement
- **Targets:** `242` compiler/verifier modules (`77,626` LOC, including `88` `src/generated/*.mjs` wrappers), TS-migration tooling, optional `z3-solver` adapter, plus final dev-only `scripts/{stdio-fixture,run-tests,benchmark-gs-multiregion-e2e,build-native-tensor-cpu}.mjs`.
- **Approach:** Complete remaining `src/selfhost/*.gs` coverage (`unicode_identifier_key_step` body/stub resolution if needed), replace `src/generated/*.mjs` JS mirrors with pure-GS ELF64 artifacts, and retire `src/*.mjs` + `package.json` runtime entrypoints once all callers use `scripts/gs` and zero-libc binaries.
- **Acceptance Criteria:**
  - `ACTIVE_MJS=0` across runtime paths (`src/` and `scripts/`), `0` runtime Node.js calls in `sh scripts/gs verify-all`.
  - `selfhost-pure-gs/` `5/5` bit-exact fixpoint (`zero_libc=5/5`), `GS_NATIVE_SELF_TEST=PASS`, `apps=6 failed=0`.
  - `GS_VERIFY_ALL=PASS steps=7/7` and `GS_RELEASE_SEAL=PASS` with updated `SHA256SUMS`.
