# Wave 17 — Stage 1 `ints(...)` Constructor Lowering Prototype

- **Host / Workspace:** `de3`, isolated prototype in `/tmp/gs-w17-ints/` (live `/srv/projects/gs-code/src/*`, `src/selfhost/*`, and `src/generated/*` untouched)
- **Patch artifact:** `docs/wave17-ints-unlock.patch` (124 lines / 6,250 bytes; `patch --dry-run -p1` passed cleanly against live `src/selfhost/source-inventory-builder.gs` and `src/selfhost/record-elf-linker.gs`)
- **Fixpoint verification:** **5/5 bit-exact (`G1 === G2 === G3`)**
- **Direct native ELF verification:** **PASS** on `simple.elf` (5/5 cases) and `hbyte.elf` (9/9 cases, full 176-byte `efc_header_byte` table)

## 1. Root-Cause Split of `ints(...)` (12 Functions) & `ints_concat`/`text_*` (5 Functions)

| Class | Count (`c40`) | Modules / Functions | Unlock Requirement |
|---|---:|---|---|
| **Pure `ints_get(ints(...), idx, def)`** | **7** (7) | `elf-scalar-check.gs` (5: `efc_expected`, `efc_header_byte`, `efc_layout`, `efc_step`, `efc_verify`), `elf-scalar-link.gs` (2: `elink_finish`, `elink_scalar`) | **Stage 1 only** — zero heap allocation (unlocked in this wave) |
| **Dynamic / owned `ints(...)` value** | **5** (4) | `elf-clock.gs::clock_effect_filter`, `graph.gs::graph_offsets`, `source-view.gs::source_view_unchanged`, `unicode-nfc.gs::nfc_drop`, `unicode.gs::unicode_identifier_key` | Stages 2–5 owned-`ints` allocation / `iterate` / `fold` support |
| **`ints_concat` / `text_slice` / `text_concat`** | **5** (5) | `unicode-nfc.gs::{nfc_compose_step, nfc_decompose, nfc_insert}`, `unicode.gs::unicode_identifier_key_step`, `source-view.gs::source_view_anchor_step` | Stages 2–5 heap/slice opcodes (not present in current 5-stage selfhost) |

`grep` across `src/selfhost/{record-projector,source-inventory-resolver,source-inventory-builder,record-emitter,record-elf-linker}.gs` confirmed zero existing support for `ints_concat`, `text_slice`, `text_concat`, or owned `ints(...)` allocation.

## 2. Patch Summary (`docs/wave17-ints-unlock.patch`)

Only 2 files differ from the live working tree (Wave 16 safe cap bumps are already present in live `src/selfhost/`):

1. **`src/selfhost/source-inventory-builder.gs`:**
   - Added sparse `ints_get(ints(...), idx, def)` Stage 1 lowering using unused arena pool `s[103000..119999]` (zero overlap with `oc <= 89000`, `fb <= 102288`, `queue >= 120000`) and bump pointer `s[27]` (initialized to `103000` in `ib_compile_fn`).
   - Added helpers: `ib_emit_u12`, `ib_ints_is_zero`, `ib_ints_close`, `ib_ints_save`, `ib_vpop1`, `ib_ints_emit_step`, `ib_ints_finish_bounds`, `ib_ints_finish_go_after`, `ib_ints_finish_go`, `ib_ints_finish_get`.
   - Zero-valued elements are elided during `ib_ints_save` so large sparse tables (such as the 176-byte ELF header in `efc_header_byte`) emit only non-zero comparisons plus a bounds guard (`idx < 0 || idx >= m ? def : acc`).
   - Parser hooks: `tk==17` in `ib_parse_prefix` (only when inside `ints_get(` arg 0: `tag==4 && a1==3 && a3==0`), `tk==21` for empty `ints()`, and `tag==10` / `tag==9` transitions in `ib_parse_delim_go`.
   - **Linear-use fix:** All `s`-mutating chains in `ib_ints_close`, `ib_ints_emit_step`, `ib_ints_finish_bounds`, and `ib_ints_finish_go_after` were written strictly linearly (no duplicated `let s1`/`s2` references), fixing both a `vsp=2` stack bug and eliminating ~14.3 KB of duplicated codegen (`builder` shrank from `159,284 B` to `144,927 B`).
2. **`src/selfhost/record-elf-linker.gs`:**
   - Bumped `ints_len(g) > 131072` → `ints_len(g) > 229384` on line 187 (matching the existing `nb <= 229376` check on line 188) to accommodate the enlarged `builder` binary.

## 3. 5/5 Bit-Exact Fixpoint Proof

Verified via `node /tmp/gs-w17-ints/run_fixpoint.mjs` (bootstrapping `g0p-linker.elf` first, with `projector` `s=147456` and `linker` `loanA=262144`):

`FIXPOINT G1===G2: 5/5  G2===G3: 5/5`

| Artifact | Size (bytes) | SHA-256 (`G1 = G2 = G3`) |
|---|---:|---|
| `builder` | 144,927 | `9438b8fe6e25371fb6f6b7e089610049e614f81ae2faac88a1261c7c0feb844c` |
| `resolver` | 54,473 | `da732fb6ea9b5dd356baf3b31279467b53114fed1a4fbc24c88d0805206c35e0` |
| `projector` | 131,116 | `bb1a182ef7a9e491d4034075ae58dd8dc0fd43a80984c14c1472a349bc248e71` |
| `emitter` | 21,111 | `7e5dcf4aaa4fc7f26fe38ded44609937b3a25c82ff17c87f77619ac64fe82ebb` |
| `linker` | 44,948 | `84460f5c2e7aa43add61c6ddf8872e4c190c5df17bf085620d0911ae4bdb4b05` |

## 4. Direct End-to-End Native ELF Execution Proof

Both test programs were compiled end-to-end through all 5 `g3-*.elf` stages and executed natively on Linux x86-64:

- **`/tmp/gs-w17-ints/simple.elf` (1,637 B):** `fn h(i:int)->int = ints_get(ints(10,0,20),i,-1)` — **5/5 PASS** (`-1→-1, 0→10, 1→0, 2→20, 3→-1`).
- **`/tmp/gs-w17-ints/hbyte.elf` (4,959 B):** `efc_header_byte(i, 1024)` extracted verbatim from `src/selfhost/elf-scalar-check.gs` (176-byte ELF header table, `efc_byte` helper) — **9/9 PASS** (`-1→-1, 0→127, 1→69, 18→62, 24→176, 100→0, 168→16, 175→0, 176→-1`).

## 5. Before / After Full Sweep Coverage

Updated `sweep_proto.py` to match live `record-projector.gs` (`131072 → 147456`). Elapsed: `140.94s`.

### `selfhost_87` (`scope: selfhost_85_modules`, 2,716 definitions)

| Metric | Live Baseline | Wave 16 | **Wave 17** | Delta vs. W16 | Delta vs. Base |
|---|---:|---:|---:|---:|---:|
| `compiled_functions` | 2,597 | 2,601 | **2,628** | **+27** | **+31** |
| `coverage_pct` | 95.62% | 95.77% | **96.76%** | **+0.99 pp** | **+1.14 pp** |
| `direct_abi_functions` | 1,131 | 1,133 | **1,151** | +18 | +20 |
| `adapter_abi_functions` | 1,220 | 1,222 | **1,231** | +9 | +11 |
| `scalar_table_lowered_functions` | 246 | 246 | 246 | 0 | 0 |
| `S1_fail(st1=0,ln=0)` | 48 | 34 | **27** | **−7** | **−21** |
| `S3_fail(st=0,magic=0)` | 22 | 27 | **12** | **−15** | **−10** |
| `ELF gen3-linker.elf exited 3` | 2 | 5 | **0** | **−5** | **−2** |
| `abi_unsupp_ret_or_regions` | 39 | 39 | 39 | 0 | 0 |
| `ELF gen3-builder.elf exited 3` | 5 | 5 | 5 | 0 | 0 |
| `S4_fail(st=0)` | 1 | 3 | 3 | 0 | +2 |
| `S2_fail(st=0,magic=0)` | 2 | 2 | 2 | 0 | 0 |

### `compiler_40` (`scope: compiler_40_modules`, 1,466 definitions)

| Metric | Live Baseline | Wave 16 | **Wave 17** | Delta vs. W16 | Delta vs. Base |
|---|---:|---:|---:|---:|---:|
| `compiled_functions` | 1,383 | 1,385 | **1,398** | **+13** | **+15** |
| `coverage_pct` | 94.34% | 94.47% | **95.36%** | **+0.89 pp** | **+1.02 pp** |
| `direct_abi_functions` | 565 | 565 | **571** | +6 | +6 |
| `adapter_abi_functions` | 610 | 612 | **619** | +7 | +9 |
| `scalar_table_lowered_functions` | 208 | 208 | 208 | 0 | 0 |
| `S1_fail(st1=0,ln=0)` | 40 | 31 | **24** | **−7** | **−16** |
| `S3_fail(st=0,magic=0)` | 10 | 15 | **12** | **−3** | +2 |
| `ELF gen3-linker.elf exited 3` | 2 | 3 | **0** | **−3** | **−2** |
| `abi_unsupp_ret_or_regions` | 28 | 28 | 28 | 0 | 0 |
| `S2_fail(st=0,magic=0)` | 2 | 2 | 2 | 0 | 0 |
| `S4_fail(st=0)` | 0 | 1 | 1 | 0 | +1 |
| `ELF gen3-builder.elf exited 3` | 1 | 1 | 1 | 0 | 0 |

### Key Per-Module Highlights (Wave 17)

- **`selfhost/elf-scalar-check.gs`:** **27/27 (100%)** (`direct: 1, adapter: 26, failures: {}`)
- **`selfhost/elf-scalar-link.gs`:** **39/39 (100%)** (`direct: 18, adapter: 21, failures: {}`)
- **`selfhost/search.gs`:** **69/69 (100%)** (up from 67/69 in Wave 16; `direct: 21, adapter: 48, failures: {}`)
- **`selfhost/source-arithmetic.gs`:** **133/154** (up from 132/154)
- **`selfhost/module-index.gs`:** **18/21** (up from 17/21)
- **`selfhost/mldsa-protocol.gs`:** **96/98** (up from 95/98)
- **`selfhost/source-link.gs`:** 228/232 (`S3_fail: 2, S4_fail: 1, abi_unsupp: 1`)
- **`selfhost/unicode-nfc.gs`:** 80/90 (`S1_fail: 9`, `gen3-builder exit 3: 1`)
- **`selfhost/unicode.gs`:** 31/40 (`S1_fail: 8, abi_unsupp: 1`)
- **`selfhost/source-view.gs`:** 10/16 (`S1_fail: 5, abi_unsupp: 1`)
- **`selfhost/elf-clock.gs`:** 9/11 (`S1_fail: 1, abi_unsupp: 1`)
- **`selfhost/graph.gs`:** 5/6 (`S1_fail: 1`)

## 6. Wave 18 Roadmap (Remaining `S1_fail` = 27 / `c40` = 24)

1. **Fix sweep preprocessor `let`-stripping bug (6 functions, `c40=6`):** `source-view.gs` (3) and `unicode.gs` (3) fail only because the sweep preprocessor stripped `let` from `ensures`/bindings.
2. **Raise `tc` token-buffer cap (3 functions, `c40=3`):** `unicode-nfc.gs::{nfc_data_decompose, nfc_decompose_step, nfc_ordered_nfd}`.
3. **Stages 2–5 owned-`ints` allocation + `ints_concat` / `text_slice` / `text_concat` (10 functions, `c40=9`):** Unlocks the remaining 5 `ints(...)` functions (`elf-clock.gs`, `graph.gs`, `source-view.gs`, `unicode-nfc.gs`, `unicode.gs`) plus 5 `ints_concat`/`text_*` functions.
4. **Clear remaining `S3_fail` (12) and `S4_fail` (3):** Mostly `module-index.gs` (3), `source-arithmetic.gs` (3), `source-link.gs` (3), and `mldsa-protocol.gs` (2).
