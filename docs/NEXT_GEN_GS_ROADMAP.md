# Next-Gen GS Code Roadmap (6 Architectural Shifts)

Status baseline: `origin/main` at `13e588af` (rebased onto latest `origin/main` at merge time).
All statuses are strictly factual (`DONE` / `IN_PROGRESS` / `PLANNED`) with zero aspirational inflation.

## 1. Bitwise / Frame ABI
- **Status:** `DONE`
- **Goal:** Full 64-bit bitwise intrinsics, unboxed stack/frame record layouts, high-arity parameter lowering, and zero-copy `(ptr, len)` returns for `text` and `seq(text)`.
- **Landed & closed in `origin/main`:**
  - Skip-ABI Waves 1–3 (`scripts/test-skip-abi-wave1-high-arity.sh`, `wave2-nints`, `wave3-text-ret`), wired into `scripts/gs-doctor.sh`.
  - Record-projector shrink via `tp_z` and unified `tp_root` LCA-dominator emitter improvements.
  - All 5 64-bit bitwise intrinsics (`&`, `|`, `^`, `<<`, `>>`) verified in S4 (`record-emitter.gs`) to emit single native x86_64 instructions: `and %rcx,%rax` (`48 21 c8`), `or %rcx,%rax` (`48 09 c8`), `xor %rcx,%rax` (`48 31 c8`), `shl %cl,%rax` (`48 d3 e0`), `shr %cl,%rax` (`48 d3 e8`).
  - Unboxed multi-word scalar frame loops (`--regions 0`, zero heap/region allocation) verified with deterministic double-build SHA-256, differential parity (`mix_bits`, `hi_xor` `1<<40`, `hot_loop` `n=16` → `103784954`), and `n=100000` latency benchmark.
  - Regression gate `scripts/test-shift1-bitwise-frame-abi.sh` (`GS_SHIFT1_BITWISE_FRAME_ABI=PASS`) wired into `scripts/gs-doctor.sh`.

## 2. Native Authoring Kernel v2 (`--autofix --repair --json`)
- **Status:** `DONE`
- **Goal:** Migrate the deterministic "brains" of GS Code from Node.js (`src/native-diagnostics.mjs`, `src/native-pure-repair.mjs`) to a pure-GS zero-libc ELF64 kernel + thin pure-POSIX launcher (`scripts/gs autofix`) with zero Node/Python/sed/awk/libc in the hot path.
- **Landed & closed in `origin/main`:**
  - `selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_authoring_core.elf` (38,344 B, zero-libc `INTERP=0 DYN_SEC=0 NEEDED=0`, `KERNEL_V2_SELFTEST: 6/6 PASS`): executes all AST/text transforms directly in ELF64 (`collapse-empty-semicolons`, `visibility-prefix`, `keyword-alias`, `operator-alias`, `boolean-keyword`, `type-alias`, `header-arrow`, `remove-return`, `text-slice-lowering`, `pure-block-to-let`, `brace-if-to-ternary`, `if-to-ternary`, `math-idiom-lowering`, `type-directed-primitive`, `missing-semicolon`, `maskStringsAndComments`, `counterexample_1line`), strict in-process validated `gs-code/native-diagnostics-v2` JSON, and deterministic `--deterministic` mode. Fixed rule ordering so `brace-if-to-ternary` runs before `pure-block-to-let` (`= if (c) { return a; } else { return b; }` lowers cleanly to ternary).
  - `selfhost-pure-gs/gates/native-authoring-kernel-v2/gs_native_wp_repair_core.elf` (34,048 B, zero-libc `INTERP=0 DYN_SEC=0 NEEDED=0`, `WP_REPAIR_V2_SELFTEST: 6/6 PASS`): interprocedural callee precondition & postcondition WP synthesis (`--repair --json`, strict `gs-code/native-wp-repair-v2` schema, greedy backward pruning).
  - `tools/gs-native-authoring/gs_authoring_kernel.elf` (2,967 B, pure-GS `authoring_kernel.gs`, zero-libc, deterministic SHA-256): bitmask classifier (`--classify`, real `k.in`/`k.out` signals `0`/`33`/`55`/`63`).
  - `tools/gs-native-authoring/gs-autofix.sh`: thin pure-POSIX I/O launcher (`--json`, `--check`, `--repair`, `--deterministic`, `--max-passes`, `--build`, `--selftest`, `--classify`) with **zero** `sed`/`awk`/`node`/`python`/`perl`/`ruby` transform logic.
  - `scripts/test-native-authoring.sh` (`GS_NATIVE_AUTHORING=PASS`, `selftest=12/12`, `wp_repair=1`, `compile_roundtrip=1`) wired into `scripts/gs-doctor.sh`.

## 3. Symbol-Level Semantic Store (`gs-query` / `gs-patch`)
- **Status:** `DONE`
- **Goal:** Replace whole-file text grepping and ad-hoc patching with a content-addressed, symbol-indexed semantic graph exposed via zero-libc `gs-query` and `gs-patch` subcommands.
- **Landed in `origin/main` (`GS-SHIFT3-SYMBOL-STORE-FULL-CLOSURE`):**
  - `tools/gs-symbol-store/gs_symbol_store_core.elf` (21,024 B, freestanding zero-libc static ELF64 built from `tools/gs-symbol-store/symbol_store_core.c` + `gs_rt_fs.s` + `gs_rt_arena.s`, `INTERP=0 DYN_SEC=0 NEEDED=0`, deterministic double-build verified) with embedded FIPS 180-4 SHA-256, `index`, `query` (`--list`, `--raw`, `--stats` with `GS_QUERY=PASS ... savings_pct=...%`, `--deps-only`, `--json`, `--sha256`, `// DEPS_SIGNATURES`), `deps` (forward + `--reverse`), cross-file `graph`, transitive `invalidate`, and atomic transactional `patch` (`--expect-sha256` / `--expect-file-sha256` exit `3` reject leaving file untouched, `--backup`, stdin `-`, `--invalidate-dir`).
  - `tools/gs-symbol-store/gs_symbol_store_kernel.elf` (3,159 B, pure-GS `symbol_store_kernel.gs` compiled via `scripts/gs-selfhost-compile.sh`, zero-libc, deterministic rebuild, `SHA256SUMS` sealed alongside `build.sh` and `gs_symbol_store_core.elf`).
  - `tools/gs-symbol-store/gs-symbol-store.sh`: thin pure-POSIX launcher (zero `sed`/`grep`/`awk`/`node`/`python`/`perl`/`ruby`) executing `gs_symbol_store_core.elf`.
  - Pure-POSIX verification suites `scripts/test-symbol-store.sh` (`GS_SYMBOL_STORE=PASS zero_libc=1 det=1`) and `scripts/test-gs-symbol-store.sh` (`GS_SYMBOL_STORE_SMOKE=PASS`, including cross-file graph, transitive invalidation, and mismatch `--expect-sha256`/`--expect-file-sha256` negative tests) wired into `scripts/gs-doctor.sh`.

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
- **Status:** `DONE`
- **Goal:** Replace ambient shell/OS access with explicit, typed capability handles enforced by seccomp-BPF + declarative manifests + scoped tokens + compile-time static effect checking.
- **Landed in `origin/main` (`GS-NEXT-SHIFTS-ROADMAP-FULL-CLOSURE`):**
  - Default seccomp-BPF isolation in `scripts/gs-selfhost-compile.sh` (`--no-isolate` opt-out) + `scripts/gs-cap-bpf-gen.sh` deterministic classic BPF generator + `src/selfhost/cap-io-policy.gs` zero-libc verifier + `scripts/gs run-sandboxed`.
  - Zero-libc utility ELFs under `selfhost-pure-gs/bin/` (`gs_env_exec.elf`, `gs_fs_ops.elf`, `gs_core_util.elf`, `gs_mktemp.elf`, `gs_pack_le.elf`, `gs_od_read.elf`).
  - `tools/gs-cap-runtime/cap_token_kernel.gs` compiled to standalone zero-libc ELF64 (`tools/gs-cap-runtime/gs_cap_token_kernel.elf`, no `DT_NEEDED`, deterministic rebuild, `SHA256SUMS` sealed) enforcing hard-deny syscalls, W^X `mmap(PROT_EXEC)` denial, TTL expiry, and non-escalation against manifest `scope_mask`.
  - Declarative JSON Schema `tools/gs-cap-runtime/cap-manifest.schema.json` and pure-POSIX CLI `tools/gs-cap-runtime/gs-cap.sh` wired into `scripts/gs cap` (`verify`, `check-effect`, `mint-token`, `verify-token`).
  - Full-closure smoke test `scripts/test-cap-runtime-full.sh` (`GS_CAP_RUNTIME_FULL=PASS zero_libc=1 det=1 schema=1 effect_check=PASS token_matrix=10/10 zero_node=1`) wired into `scripts/gs-doctor.sh`.

## 6. Agentic Arena Benchmark + Evolution Protocol
- **Status:** `DONE`
- **Goal:** Evaluate direct GS and authoring-assisted GS (`scripts/gs autofix --json`) on identical held-out engineering tasks with pass/fail, latency, ELF bytes, and SHA-256 determinism accounting, recording sealed results into `evolution/reports/`.
- **Landed in `origin/main` (`GS-SHIFT6-ARENA-EVOLUTION-FULL-CLOSURE`):**
  - `integration/native-bench-zero-libc/` with 96/96 deterministic pure-GS ELF64 harnesses (`scripts/gs bench`, SHA256SUMS sealed).
  - `evolution/` corpus and `docs/EVOLUTION.md` cumulative discovery protocol.
  - `tools/gs-arena/arena_score_kernel.gs` compiled to standalone zero-libc ELF64 (`tools/gs-arena/gs_arena_score_kernel.elf`, no `DT_NEEDED`, deterministic rebuild, `SHA256SUMS` sealed).
  - Pure-POSIX `tools/gs-arena/gs-arena.sh` wired into `scripts/gs arena`: runs all 16 held-out paired tasks (`benchmarks/agentic-arena/tasks.tsv`) comparing direct GS vs `scripts/gs autofix --json`, seals `evolution/reports/arena-shift6-latest.tsv` + `arena-shift6-latest.SHA256SUMS`.
  - Smoke test `scripts/test-arena-evolution.sh` (`GS_ARENA_EVOLUTION=PASS zero_libc=1 det=1 tasks=16/16 evo_sealed=1 zero_node=1`) wired into `scripts/gs-doctor.sh`.
