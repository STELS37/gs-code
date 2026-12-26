# Unified Compiler Core Plan (Master Plan P2)

Audit date: `2026-12-26` (`de3:/srv/projects/gs-code`).
Scope: map all active frontends, AST/IR representations, and codegen paths across `selfhost-pure-gs/` and `src/selfhost/`, quantify duplication and remaining external build dependencies, and remove the first provably redundant fallback path.

## 1. Active Selfhost Compiler Pipeline (`selfhost-pure-gs/`)

Primary entry: `scripts/gs-selfhost-compile.sh` -> `gs_driver_p3.elf --compile` -> 5 zero-libc S1–S5 stages in `selfhost-pure-gs/gen/` (`592,363 B` total, `tc_fp=ad46ec261068f26f41ada21da13b52e1053d9aeda0a6be0cb58a50bc960f59b5`).

| Stage | Source (mirrored 1:1 in `src/selfhost/` & `selfhost-pure-gs/src/`) | Active ELF (`selfhost-pure-gs/gen/`) | Size (B) | Input -> Output IR |
|---|---|---|---:|---|
| Pre (opt) | `scripts/pure-gs/gs_semantic_lower_cli.elf` | optional semantic lowerer | — | `enum`/`machine`/`topology`/`law`/`match`/`::can_transition` -> core `.gs` |
| S1 | `source-inventory-builder.gs` | `native-source-inventory-builder-linux.elf` | 105,823 | UTF-8 source bytes (`u8->i32le`) -> `inv.s32` |
| S2 | `source-inventory-resolver.gs` | `native-source-inventory-resolver-linux.elf` | 34,063 | `inv.s32` + geo words -> resolved table + string pool |
| S3 | `record-projector.gs` | `native-record-projector-linux.elf` | 90,335 | resolved table -> `ir.s32` (magic `91001`, 4-word header + 5 words/insn) |
| S4 | `record-emitter.gs` | `native-record-emitter-linux.elf` | 80,191 | `ir.s32` + `native-record-instruction-atlas.s32` (`8,304 B`) + pool -> x86_64 code record |
| S5 | `record-elf-linker.gs` | `native-record-elf-linker-linux.elf` | 281,951 | code record -> standalone zero-libc Linux x86_64 ELF |

Driver & constraints (untouched):
- `selfhost-pure-gs/bin/gs_driver_p3.elf` (`72,096 B`, sha256 `dd7b224a8450...65f8e7`) — handles `--compile`, `--det-compile`, `--verify-stack`, `--fixed-point`, `--list-deps`, `build`, `run`, `test`, `query`, `patch`, `dedup`.
- `src/selfhost/sha256.gs` (`10,272 B`, sha256 `3a35149d8e80...92de1f`) — untouched.

## 2. Parallel Frontends, IRs & Codegen Paths (`src/selfhost/` & `src/generated/`)

- **6-file exact mirror** (`src/selfhost/` <-> `selfhost-pure-gs/src/`): `record-elf-linker.gs` (16,794 B / 224 L), `record-emitter.gs` (40,549 B / 515 L), `record-projector.gs` (53,132 B / 779 L), `source-inventory-builder.gs` (58,648 B / 844 L), `source-inventory-resolver.gs` (15,299 B / 154 L), `unicode-nfc.gs` (118,237 B / 390 L). Total: **302,659 B, 2,906 L, 0 diffs**.
- **Parallel `.gs` compiler modules in `src/selfhost/`** (outside active 5-stage mirror):
  - `lex/parse/syntax`: 8 files, `106,817 B`, `1,882 L`, `306` fns (`lexical.gs`, `parser.gs`, `parser-graph.gs`, `syntax.gs`, `frontend.gs`, `source-inventory-builder.gs`, `source-context.gs`, `source-view.gs`).
  - `type/semantic/ir`: 10 files, `221,583 B`, `4,027 L`, `699` fns (`semantics.gs`, `types.gs`, `type-graph.gs`, `unified-type-graph-6stage.gs`, `source-inventory-resolver.gs`, `source-link.gs`, `source-arithmetic.gs`, `record-projector.gs`, `record-instruction-atlas.gs`, `graph.gs`).
  - `codegen/emit/link`: 12 files, `152,427 B`, `2,605 L`, `541` fns (`emitter.gs`, `record-emitter.gs`, `record-elf-linker.gs`, `x86-codegen.gs`, `x86-control.gs`, `x86-crypto.gs`, `x86-vector.gs`, `elf.gs`, `elf-record.gs`, `elf-scalar-check.gs`, `elf-scalar-link.gs`, `elf-command.gs`).
  - `driver/cli/input`: 4 files, `8,445 B`, `146 L`, `28` fns (`compiler-command.gs`, `compiler-input.gs`, `authoring-kernel.gs`, `authoring-kernel-dispatch.gs`).
- **Legacy `src/generated/` ELFs** (Dec 23–24, superseded by `selfhost-pure-gs/gen/` dated Dec 26): includes `gs-native-linux.elf` (`990,513 B`), `native-source-compiler-linux.elf` (`997,867 B`), and older S1–S5 ELFs.

## 3. Quantified Duplication & External Build Dependencies

- **Duplicate `fn` definitions inside `src/selfhost/*.gs`:** **42** names defined in >1 file out of `3,156` unique `fn` names:
  - `unified-type-graph-6stage.gs` duplicates **20** `tg_*` functions from `type-graph.gs` and **7** `type_*` functions from `types.gs` (plus `arena_set2`).
  - `arena-ops.gs` duplicates `arena_get` (3x), `arena_get_or_neg1` (2x), `arena_set0` (2x), `arena_set2` (4x) across `record-elf-linker.gs`, `record-projector.gs`, `source-inventory-resolver.gs`, and `unified-type-graph-6stage.gs`.
  - `authoring-kernel-dispatch.gs` duplicates `pruned_guard_count` and `saved_bytes` from `authoring-kernel.gs`.
- **Remaining non-`.gs` files in `selfhost-pure-gs/` (excl. `cores-bundle-*` and `bin/`):** **148** total — `.s`: **88**, `.sh`: **46**, `.h`: **7**, `.py`: **6**, `.c`: **1** (`selfhost-pure-gs/runtime/gs_driver_p3.c`, pinned bootstrap driver).
- **Remaining JS/Node modules in `src/selfhost/`:** **3** files (`44,949 B`) — `bootstrap-targets.mjs` (`22,756 B`), `describe.mjs` (`9,803 B`), `modules.mjs` (`12,390 B`).
- **Driver/tooling scripts in `scripts/`:** `gs-selfhost-compile.sh`, `gs-selfhost-bootstrap.sh`, `build-pure-gs.sh`, `gs-symbol-store.py`, `gs-target-emit.py`, `gs-doctor.sh`.

## 4. Redundant Fallback Removed in This Change

Removed the superseded `gs_launcher_p2.elf` fallback branch (`LAUNCHER_P2` resolution + `if [ -z "$DEPS" ] && [ "$RESULT_SCALAR" = "1" ] ...`) from `scripts/gs-selfhost-compile.sh`.
`gs_driver_p3.elf --compile` is a strict superset (supports single-file, `--dep`, `--region-result`, `--scalar-result`, and `import std/*`), and the `GS_NO_FAST_LAUNCHER=1` S1–S5 shell pipeline remains intact for direct stage verification.
Also fixed 3 infinite self-recursion bugs in `scripts/gs-selfhost-compile.sh` (`gs_env_exec`, `gs_cat`, `gs_dd` calling themselves instead of `"$ENV_EXEC"`, `"$CORE_UTIL" cat`, `"$CORE_UTIL" dd`), verified bit-exact ELF parity (`1,875 B`, sha256 `227e563991d81028`) between `gs_driver_p3.elf --compile` and `GS_NO_FAST_LAUNCHER=1`.

## 5. Next Consolidation Milestones (P2)

1. Deduplicate `arena_*` helpers into `src/selfhost/arena-ops.gs` and collapse `type-graph.gs` / `types.gs` into `unified-type-graph-6stage.gs` with single-source imports.
2. Replace `src/selfhost/{bootstrap-targets,describe,modules}.mjs` once `gs_driver_p3.elf` covers all manifest/describe queries.
3. Collapse the `src/selfhost/` <-> `selfhost-pure-gs/src/` 6-file mirror into one canonical source directory (with a symlink or direct path in build recipes).
4. Retire superseded compiler ELFs from `src/generated/` after 2 independent reproducible builds from `selfhost-pure-gs/gen/`.
5. Lift pure-GS streaming fd/byte-slice syscall ABI to retire the single remaining `selfhost-pure-gs/runtime/gs_driver_p3.c`.
