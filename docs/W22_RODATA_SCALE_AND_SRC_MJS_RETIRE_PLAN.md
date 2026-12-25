# `W22_RODATA_SCALE_AND_SRC_MJS_RETIRE_PLAN.md`

Snapshot: `2026-12-25` on `de3:/srv/projects/gs-code/` (`origin/main` @ `a6b539e3`, post-`W20` `bc616061`).
Companion to [`docs/ABI_V2_CUTOVER_MATRIX.md`](ABI_V2_CUTOVER_MATRIX.md). Read-only audit: **zero** edits to `src/selfhost/*.gs`, `std/`, `scripts/zero-libc-generators/`, `pillar5/`, or `src/*.mjs`; **zero** new `.c` or stub `.elf` files.

---

## 1. Post-`W20` `S1–S5` Compiler Footprint & `.rodata` Architecture

Total `S1–S5` self-host compiler ELF64 footprint after `W20` (`sys_mkdirat`/`sys_unlinkat`/`sys_renameat2` + fail-closed seccomp): **`396,475 B`** (single `PT_LOAD` `R+X` segment, `e_entry=0x4000b0`, `ph=2`, `sh=0`).

| Stage | ELF64 Binary (`selfhost-pure-gs/gen/`) | ELF Bytes | `zlib -9` Bytes (%) | `.gs` Bytes | `.gs` Lines | Quoted Literals in `.gs` |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| `S1` | `native-source-inventory-resolver-linux.elf` | `33,135` | `12,320` (37.2%) | `14,785` | `154` | `0` |
| `S2` | `native-source-inventory-builder-linux.elf` | `74,879` | `28,979` (38.7%) | `42,172` | `688` | `1` (1 B) |
| `S3` | `native-record-projector-linux.elf` | `70,991` | `26,856` (37.8%) | `43,353` | `633` | `0` |
| `S4` | `native-record-emitter-linux.elf` | `68,751` | `23,367` (34.0%) | `34,098` | `447` | `0` |
| `S5` | `native-record-elf-linker-linux.elf` | `148,719` | `37,780` (25.4%) | `13,819` | `211` | `0` |
| **Total** | **`S1–S5`** | **`396,475`** | **`129,302` (32.6%)** | **`148,227`** | **`2,133`** | **`1` (1 B)** |

### Key Architectural Findings
1. **Zero compiler-internal `.rodata` string duplication**: `S1–S5` `.gs` sources contain effectively **0 string literals** — all compiler metadata is integer/byte-array encoded inside `ints` buffers. The `.rodata` limit is strictly a **target-emission** ceiling in `S4` (`src/selfhost/record-emitter.gs`).
2. **Exact `S4` `.rodata` hard limits** (`src/selfhost/record-emitter.gs:211-213, 374-392`):
   - `rs_emit_rodata_lea(s, p, x, rbase)`: `d = (rbase + x) - (p + 7)`, base offset `b = 262144 + p` (`0x40000`).
   - `rs_publish_go`: `plen < 0 || plen > 131072 || rbase + plen > 1835008 ? rs_bad(s)` → **single-pool `.rodata` cap = `131,072 B` (128 KiB)**; total code+rodata ceiling = **`1,835,008 B` (`0x1C0000`, 1.75 MiB)**.
3. **Unrolled emitter bloat in `S5`**: `native-record-elf-linker-linux.elf` is **`148,719 B`** from only `13,819 B` of `.gs` (**10.76×** expansion; `zlib -9` ratio **25.4%**) due to unrolled `el_b2(el_b5(el_b3(...)))` emission chains. Factoring `S5` byte emitters into indexed loops/helpers is the single largest size win inside `S1–S5` itself (does not block `.rodata` scaling, but frees headroom for `W22+` compiler features).

---

## 2. Target `.rodata` Demand, Duplicate Savings & Multi-Chunk Layout

Measured across single- and double-quoted string literals (upper bound for static `.rodata` pool before dead-code elimination, `+1 B` NUL per unique literal):

| Target Module | LOC | Size (B) | Total Lits | Unique Lits | Raw Pool (B) | Dedup+NUL (B) | Dup Saving (B / %) | Fits `131,072 B`? | Chunks (`32K` / `64K`) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | --- |
| `src/cli.mjs` | `40,743` | `2,399,541` | `17,438` | `5,074` | `222,621` | **`137,581`** | `90,114` (**40.5%**) | **NO** (`+91,549 B` raw; **`+6,509 B` dedup**) | `5` / `3` |
| `src/mcp-stdio.mjs` | `24,530` | `1,480,101` | `8,137` | `3,679` | `136,772` | **`111,008`** | `29,443` (**21.5%**) | Raw **NO** (`+5,700 B`); **Dedup YES** (`20,064 B` free) | `4` / `2` |
| `src/evolution.mjs` | `35,214` | `1,862,391` | `8,898` | `2,398` | `82,345` | **`51,730`** | `33,013` (**40.1%**) | **YES** (`79,342 B` free dedup) | `2` / `1` |
| `src/native-proof.mjs` | `7,064` | `377,947` | `2,089` | `469` | `20,077` | `11,275` | `9,271` (46.2%) | YES | `1` / `1` |
| `src/native-language.mjs` | `3,073` | `162,906` | `1,372` | `506` | `11,420` | `7,695` | `4,231` (37.0%) | YES | `1` / `1` |
| `src/native-machine-linux.mjs` | `1,444` | `90,308` | `879` | `394` | `10,821` | `7,712` | `3,503` (32.4%) | YES | `1` / `1` |
| `src/adapters/typescript.mjs` | `2,556` | `123,867` | `874` | `382` | `8,138` | `6,067` | `2,453` (30.1%) | YES | `1` / `1` |
| `src/snapshot.mjs` | `1,308` | `68,524` | `584` | `297` | `7,435` | `5,808` | `1,924` (25.9%) | YES | `1` / `1` |
| `src/graph.mjs` | `106` | `6,639` | `92` | `70` | `1,806` | `1,714` | `162` (9.0%) | YES | `1` / `1` |

Top duplicate hotspots (immediate interns / suffix-merge candidates):
- `src/cli.mjs`: `'text__typescript_migration'` (`×656`, saves **`17,030 B`**), `'int'` (`×731`, saves `2,190 B`), `'selfhost-pure-gs/gates/test-mjs-retired/cli_blocked_inv...'` (`×27`, saves `1,924 B`).
- `src/evolution.mjs`: `'int'` (`×453`, saves `1,356 B`), `'literal'` (`×181`, saves `1,260 B`), `'bool'` (`×269`, saves `1,072 B`).
- `src/mcp-stdio.mjs`: `'literal'` (`×121`, saves `840 B`), `'auto'` (`×133`, saves `528 B`), `'x86_64-sysv'` (`×47`, saves `506 B`).

### Required `W22` Multi-Chunk `.rodata` Design
1. **Hash-interned literal pool (dedup + NUL)**: eliminates `90.1 KB` (`cli`), `33.0 KB` (`evolution`), `29.4 KB` (`mcp-stdio`) = **`152.6 KB` saved immediately** before adding any multi-chunk machinery.
2. **Optional tail-suffix merging**: merges overlapping NUL-terminated suffixes (e.g., `..._blocked_inv`) in `S4` emission pass for another ~5–15% gain on `cli.mjs` and `mcp-stdio.mjs`.
3. **Chunked `.rodata` table in `S4`/`S5`**:
   - Fixed chunk size: **`65,536 B` (64 KiB)**, up to **8 chunks (`524,288 B` total `.rodata` capacity)** — sufficient for `src/cli.mjs` (`3` chunks), `src/mcp-stdio.mjs` (`2` chunks), `src/evolution.mjs` (`1` chunk), or a combined monolith (`5` chunks, `300,319 B`).
   - Raise `rs_publish_go` guard in `src/selfhost/record-emitter.gs:377`: `plen > 131072` → `plen > 524288` (still checked against total segment ceiling `rbase + plen <= 1835008`, or raise ceiling to `4,194,304 B` if code size of `cli.mjs` > `1.3 MiB`).
   - `op==27` (`rs_emit_rodata_lea`) stays 7-byte RIP-relative `lea reg, [rip + disp32]` — x86-64 `disp32` reaches `±2 GiB`, so **zero instruction-encoding changes** are required.
   - Maintain deterministic chunk ordering (sorted by first appearance in canonical module order) to preserve `DET=true` bit-exact rebuilds.

---

## 3. Complete Remaining `.mjs` Inventory (`39` files total: `32` `src/*.mjs` + `1` adapter + `3` `src/selfhost/*.mjs` + `3` `test/*.mjs`)

Delta vs `docs/ABI_V2_CUTOVER_MATRIX.md`: `src/native-physical-buffer.mjs` is already retired (`33` → **`32`** root `src/*.mjs`; `37` → **`36`** total under `src/**/*.mjs`).

### Group A — Immediately Retirable Leaves / Zero-Caller (`0` new syscalls after `W21` or already unblocked)
| File | LOC | Callers | Blocker | Action |
| --- | ---: | ---: | --- | --- |
| `test/native-zero-dependency-audit.test.mjs` | `144` | **`0`** | none (`proc`, `fs_mut`, `crypto`) | Retire once pure-GS zero-dep audit gate replaces it |
| `src/native-python-codegen.mjs` | `99` | `1` (`src/selfhost/bootstrap-targets.mjs:7`) | JS dispatch in `bootstrap-targets.mjs` | Replace dispatch in `bootstrap-targets.mjs` → delete immediately |
| `src/native-index-search.mjs` | `136` | `2` (`src/cli.mjs:36`, `bootstrap-targets.mjs:79`) | `openat` already live (`W16`) | Port leaf + drop callers |
| `src/native-ordered-page.mjs` | `28` | `2` (`src/evolution.mjs:30`, `bootstrap-targets.mjs:76`) | pure zero-Node | Retire with `bootstrap-targets.mjs` / `evolution.mjs` |

### Group B — Retirable Immediately After `W21` (`fork`/`execve`/`wait4`/`pipe2`/`flock` + bounded loops)
| File | LOC | Size (B) | Callers | Node / Syscall Caps | Notes |
| --- | ---: | ---: | ---: | --- | --- |
| `src/graph.mjs` | `106` | `6,639` | `21` | `child_process`, `fs` (`proc`) | First `W21` target; `.rodata` only `1,714 B` |
| `src/snapshot.mjs` | `1,308` | `68,524` | `15` | `child_process`, `crypto` (`proc`, `crypto`) | Uses `src/selfhost/sha256.gs` + `W21` `execve` |
| `src/native-machine-linux.mjs` | `1,444` | `90,308` | `9` | `child_process`, `crypto`, `fs` (`proc`, `crypto`) | `.rodata` `7,712 B`; pure `W21` + SHA-256 |
| `src/native-proof.mjs` | `7,064` | `377,947` | `13` | `crypto`, `fs`, `os`, `path` (`crypto`) | `.rodata` `11,275 B`; no `proc`/`net` |
| `src/adapters/typescript.mjs` | `2,556` | `123,867` | `3` | `fs`, `module`, `path` (`getdents64`) | Already unblocked by `W18` `sys_getdents64` |
| `src/native-language.mjs` | `3,073` | `162,906` | `19` | `crypto` (`proc`, `crypto`) | Owner `c_e1cfd53cb433cfe4`; `.rodata` `7,695 B` |

### Group C — Blocked on `W22` Multi-Chunk `.rodata` + `net`/`sqlite`/`zlib`/`vm`
| File | LOC | Size (B) | Callers | Node / Syscall Caps |
| --- | ---: | ---: | ---: | --- |
| `src/cli.mjs` | `40,743` | `2,399,541` | `15` | `getdents64`, `fs_mut`, `proc`, `net`, `crypto`, `sqlite`, `zlib`, `vm_wt` |
| `src/evolution.mjs` | `35,214` | `1,862,391` | `18` | `getdents64`, `proc`, `net`, `crypto` |
| `src/mcp-stdio.mjs` | `24,530` | `1,480,101` | `13` | `getdents64`, `fs_mut`, `proc`, `net`, `crypto` |

### Group D — Pure Zero-Node / Crypto-Util Sweep (`23` files, unlocked when Group C cuts over)
- Pure zero-Node (`19` files): `native-affine.mjs`, `native-codegen.mjs`, `native-curve.mjs`, `native-layout.mjs`, `native-linear.mjs`, `native-material.mjs`, `native-module-index.mjs`, `native-motion.mjs`, `native-parser-graph.mjs`, `native-parser.mjs`, `native-path.mjs`, `native-primary-directory.mjs`, `native-raster-geometry.mjs`, `native-raster-pixels.mjs`, `native-raster.mjs` (`zlib` helper), `native-semantics.mjs`, `native-vector.mjs`, `zero-dep-schema.mjs` (+ `native-ordered-page.mjs` and `native-python-codegen.mjs` listed in Group A = `20` pure zero-Node files total).
- Crypto/util only (`3` files): `native-machine-linux-frontend.mjs`, `native-record-buffer.mjs`, `native-source-view.mjs` (`node:util`).
- Self-host JS glue (`3` files): `src/selfhost/bootstrap-targets.mjs` (255 L), `src/selfhost/describe.mjs` (153 L), `src/selfhost/modules.mjs` (138 L).
- Remaining `test/*.mjs` (`2` active files): `test/native-relations-constraints.test.mjs` (550 L, `sqlite`/`proc`/`fs_mut`), `test/native-relations.test.mjs` (113 L, referenced by `integration/tests-behavioral/gs_behav_relations.gs:3`).

---

## 4. Exact Execution Order & Parity Gates

1. **Step 1 — `W22a` Literal Deduplication + Guard Lift (`src/selfhost/record-emitter.gs`)**
   - Add hash-interned NUL-terminated string dedup table in `S4` emission pass.
   - Lift `plen` guard `131,072` → `524,288` with `65,536 B` chunked slots (up to 8 chunks).
   - **Gate**: deterministic 2× rebuild of `S1–S5` (`DET=true`, identical SHA-256) + `selfhost-pure-gs/gates/abi-v2-live-e2e/run_abi_v2_live_e2e.sh` (`rc=0`, fail-closed negative tests stay non-zero).
2. **Step 2 — `W22b` Post-`W21` Cutover (`src/graph.mjs`, `src/snapshot.mjs`, `src/native-machine-linux.mjs`, `src/native-proof.mjs`, `src/adapters/typescript.mjs`)**
   - Wire `W21` `fork`/`execve`/`wait4`/`pipe2`/`flock` + `W18` `getdents64` + `src/selfhost/sha256.gs`.
   - **Gate**: bit-exact stdout/stderr/exit-code parity against Node reference fixtures under `env -i PATH=""`, plus `gs_all_trees_master_gate.elf .` → `ALL_TREES_MASTER_GATE=PASS gates=8/8` (`rc=0`).
3. **Step 3 — `W22c` Big-3 Cutover (`src/evolution.mjs` → `src/mcp-stdio.mjs` → `src/cli.mjs`)**
   - Order by ascending `.rodata` demand: `evolution` (`51,730 B`) → `mcp-stdio` (`111,008 B`) → `cli` (`137,581 B`, requires Step 1 multi-chunk pool).
   - **Gate**: `gs_legacy_decouple_audit.elf` shows `src_mjs` ratcheting down `32 → 0` and `test_mjs` `3 → 0`; `ALL_TREES_MASTER_GATE=PASS gates=8/8` (`rc=0`), `ZERO .bak*`, `C-FREEZE` preserved.
4. **Step 4 — Bulk Sweep of Group D (`23` pure/crypto-util modules)**
   - Once Group C callers are retired, remove all remaining zero-caller `src/*.mjs` leaves in a single atomic `flock -x .git/gs-land.lock` commit.
   - **Gate**: `selfhost-pure-gs/gates/sh-retired/gs_legacy_decouple_audit.elf` reports `src_mjs=0 test_mjs=0`; `ALL_TREES_MASTER_GATE=PASS gates=8/8` (`rc=0`).
