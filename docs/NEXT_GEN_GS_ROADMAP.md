# Next-Gen GS Code Roadmap (6 Architectural Shifts)

Status baseline: `origin/main` at `13e588af` (rebased onto latest `origin/main` at merge time).
All statuses are strictly factual (`DONE` / `IN_PROGRESS` / `PLANNED`) with zero aspirational inflation.

## 1. Bitwise / Frame ABI
- **Status:** `IN_PROGRESS`
- **Goal:** Full 64-bit bitwise intrinsics, unboxed stack/frame record layouts, high-arity parameter lowering, and zero-copy `(ptr, len)` returns for `text` and `seq(text)`.
- **Already landed in `origin/main`:**
  - Skip-ABI Waves 1–3 (`scripts/test-skip-abi-wave1-high-arity.sh`, `wave2-nints`, `wave3-text-ret`), wired into `scripts/gs-doctor.sh`.
  - Record-projector shrink via `tp_z` and unified `tp_root` LCA-dominator emitter improvements.
- **Remaining:**
  - Native bitwise intrinsics (`and`, `or`, `xor`, `shl`, `shr`) lowered directly to single x86_64 instructions in S4.
  - Unboxed multi-word frame ABI for hot inner loops without heap/region allocation.

## 2. Native Authoring Kernel v2 (`--autofix --repair --json`)
- **Status:** `IN_PROGRESS`
- **Goal:** Migrate the deterministic "brains" of GS Code from Node.js (`src/native-diagnostics.mjs`, `src/native-pure-repair.mjs`) to a pure-GS zero-libc ELF64 kernel + pure-POSIX CLI (`scripts/gs autofix`) with zero Node/Python/libc in the hot path.
- **Landed in this slice (v1):**
  - `tools/gs-native-authoring/authoring_kernel.gs` compiled via `scripts/gs-selfhost-compile.sh` into standalone zero-libc ELF64 (`tools/gs-native-authoring/gs_authoring_kernel.elf`, no `DT_NEEDED`).
  - `tools/gs-native-authoring/gs-autofix.sh` wired into `scripts/gs autofix [--json] [--check] [--repair] <file.gs|->`.
  - Deterministic normalizations ported from `src/native-diagnostics.mjs`:
    - `strip-markdown-fence` (remove ```` ``` ```` code fences)
    - `strip-think-preamble` (strip `</think>` reasoning preamble)
    - `collapse-empty-semicolons` (`; ;` → `;`)
    - `visibility-prefix` (`export|pub|public|private fn` → `fn`)
    - `keyword-alias` (`function|def name(` → `fn name(`)
    - `operator-alias` (`===` / `!==` → `==` / `!=`)
    - `boolean-keyword` (Python `and` / `or` / `not` → `&&` / `||` / `!`)
    - `type-alias` (`string`/`str`/`String` → `text`, `number`/`integer`/`i64`/`i32`/`u64`/`u32`/`bigint` → `int`, `boolean`/`Boolean` → `bool`, `int[]`/`array`/`list` → `ints`)
    - `header-arrow` (`fn name(...) => expr` → `= expr`)
    - `remove-return` (`= return expr` → `= expr`)
    - `idiom-hints` (structured JSON diagnostics for `len`, `length`, `size`, `charAt`, `charCodeAt`, `substr`, `substring`, `slice`, `concat`, `get`, `set`, `reduce`, `abs`, `min`, `max`)
  - Structured JSON output (`--json`) with rule IDs, counts, `changed`, `zero_libc`, `kernel_elf_bytes`, and `diagnostics`.
  - Pure-POSIX smoke test `scripts/test-native-authoring.sh` (`GS_NATIVE_AUTHORING=PASS`) wired into `scripts/gs-doctor.sh`.
- **Remaining (v2):**
  - Full AST-level `pure-block-to-let`, `brace-if-to-ternary`, `if-to-ternary`, and `text-slice-lowering` inside pure-GS ELF64.
  - Native pure-GS weakest-precondition repair (`src/native-pure-repair.mjs` port) and typed-hole synthesis (`= ???` / `= todo`).

## 3. Symbol-Level Semantic Store (`gs-query` / `gs-patch`)
- **Status:** `IN_PROGRESS`
- **Goal:** Replace whole-file text grepping and ad-hoc patching with a content-addressed, symbol-indexed semantic graph exposed via zero-libc `gs-query` and `gs-patch` subcommands.
- **Landed in this slice (v1):**
  - `tools/gs-symbol-store/symbol_store_kernel.gs` compiled via `scripts/gs-selfhost-compile.sh` into standalone zero-libc ELF64 (`tools/gs-symbol-store/gs_symbol_store_kernel.elf`, 3,079 B, no `DT_NEEDED`, deterministic rebuild).
  - `tools/gs-symbol-store/gs-symbol-store.sh` (`index`, `query`, `patch`) with content-addressed SHA-256 per file & symbol and transactional optimistic-hash patching (`--expect-sha256` / `--expect-file-sha256`, reject on mismatch leaving file untouched).
  - `scripts/gs-query.sh` (`--index`, `--json`, `--sha256`, `--list`, `--raw`, `--stats`, `--deps-only`) and `scripts/gs-patch.sh` wired via `scripts/gs query` / `scripts/gs patch`.
  - Pure-POSIX smoke test `scripts/test-symbol-store.sh` (`GS_SYMBOL_STORE=PASS zero_libc=1 det=1`) wired into `scripts/gs-doctor.sh`.
- **Remaining:** Dependency graph queries, cross-file call-graph traversal, and transactional AST/proof invalidation hooks.

## 4. Modular Incremental Build (S2 + S4)
- **Status:** `DONE`
- **Goal:** Cache per-module Stage 2 (resolver) and Stage 4 (emitter) outputs keyed by SHA-256 of normalized source + ABI version so edits rebuild only affected modules, integrated with Shift #3 Symbol Semantic Store and deterministic Stage 5 link manifests.
- **Landed in `origin/main` (`GS-SHIFT4-MODULAR-INCREMENTAL-FULL-CLOSURE`):**
  - Pure-POSIX `scripts/gs-incremental-build.sh` with `module_sha256` + `imports_closure_sha256` + `sym_closure_sha256` + `sym_kernel_sha256` folded into Stage 2 (`K2`) and Stage 4 (`K4`) CAS keys alongside `stage_elf_sha256`.
  - Shift #3 Symbol Semantic Store (`tools/gs-symbol-store/gs-symbol-store.sh` + `gs_symbol_store_kernel.elf`) per-file content-addressed caching under `$CACHE_DIR/sym/<mod_sha>.sym.tsv` and `$CACHE_DIR/mod/<mod_sha>.meta` (`mod_total`, `mod_reused`, `mod_rebuilt` in `GS_INC_METRICS`), plus closure symbol graph `$CACHE_DIR/sym/<closure_sha>.closure.tsv`.
  - Per-stage manifests: `$CACHE_DIR/s2/<k2>.mod.tsv`, `$CACHE_DIR/s4/<k4>.mod.tsv`, `$CACHE_DIR/s4/<k4>.frag.meta`, and Stage 5 deterministic link-order manifest `$CACHE_DIR/s5/<k5>.link.tsv`.
  - Full-closure regression & real-app benchmark `scripts/test-modular-inc-s2s4.sh` (`GS_MODULAR_INC_S2S4=PASS`: synthetic 3-module cold `367ms` / warm `87ms` / single-dep invalidate `312ms` with `sym_reuse=2/3`; real `myvpn` + `std/bits.gs` cold `1153ms` / warm `88ms` / single-dep edit `473ms` with `sym_reuse=1/2`; bit-exact SHA-256 vs `--force-cold`, `zero_node=1`), wired into `scripts/gs-doctor.sh`.
  - Verified `GS_INCREMENTAL_CACHE=PASS`: `myvpn` `943ms -> 93ms`, `std-service-pilot` (11 modules) `1670ms -> 171ms` (`mod_reused=11`, `pilot_partial=S1-S4_HIT:S5_MISS`).

## 5. Capability-Based Zero-Libc I/O Runtime
- **Status:** `IN_PROGRESS`
- **Goal:** Replace ambient shell/OS access with explicit, typed capability handles enforced by seccomp-BPF + declarative manifests.
- **Already landed in `origin/main`:**
  - Default seccomp-BPF isolation in `scripts/gs-selfhost-compile.sh` (`--no-isolate` opt-out).
  - Zero-libc utility ELFs under `selfhost-pure-gs/bin/` (`gs_env_exec.elf`, `gs_fs_ops.elf`, `gs_core_util.elf`, `gs_mktemp.elf`, `gs_pack_le.elf`, `gs_od_read.elf`).
- **Remaining:** Declarative capability manifest schema, scoped fd/path/net tokens passed at launch, and compile-time effect checking for capability-guarded syscalls.

## 6. Agentic Arena Benchmark + Evolution Protocol
- **Status:** `IN_PROGRESS`
- **Goal:** Evaluate direct GS, authoring-assisted GS, and conventional languages (TS/Python) on identical held-out engineering tasks with full token, retry, regression, and wall-clock accounting.
- **Already landed in `origin/main`:**
  - `integration/native-bench-zero-libc/` with 96/96 deterministic pure-GS ELF64 harnesses (`scripts/gs bench`, SHA256SUMS sealed).
  - `evolution/` corpus and `docs/EVOLUTION.md` cumulative discovery protocol.
- **Remaining:** Automated multi-model arena runner comparing `scripts/gs autofix --json` vs baseline workflows, holding out unseen tasks, and feeding verified wins back into `evolution/`.
