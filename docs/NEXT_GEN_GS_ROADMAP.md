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
- **Status:** `PLANNED`
- **Goal:** Replace whole-file text grepping and ad-hoc patching with a content-addressed, symbol-indexed semantic graph exposed via zero-libc `gs-query` and `gs-patch` subcommands.
- **Current state:** File-level `std/manifest.tsv`, `selfhost-pure-gs/gen/`, and release seals (`scripts/gs-release-check.sh`).
- **Remaining:** Persistent symbol index, dependency graph queries, and transactional AST/symbol patching with automatic proof/hash invalidation.

## 4. Modular Incremental Build (S2 + S4)
- **Status:** `PLANNED`
- **Goal:** Cache per-module Stage 2 (resolver) and Stage 4 (emitter) outputs keyed by SHA-256 of normalized source + ABI version so edits rebuild only affected modules.
- **Current state:** `scripts/gs-selfhost-compile.sh` runs the full 5-stage S1→S5 pipeline on every invocation.
- **Remaining:** Per-module CAS cache for S2/S4, deterministic link-order stitching in S5, and cache invalidation tests.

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
