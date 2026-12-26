# RODATA_SCALE_W22_SPEC — Phase 1 Audit & Expansion Specification

- **Task:** `GS-PILLAR1-W22-RODATA-SCALE-PHASE1-SPEC-AND-AUDIT` (Phase 1 of `GS-PILLAR1-W22-RODATA-SCALE-AND-SRC-MJS-BULK-RETIRE`)
- **Date:** 2026-12-26
- **Scope:** Read-only audit + canonical expansion spec. Zero edits to `gs_driver_p3.{elf,c}`, `src/selfhost/*.gs`, `selfhost-pure-gs/src/*.gs`, or sibling-owned `selfhost-pure-gs/src-clusters/cli-mcp-bootstrap-preport/`.

## 1. Exact Measured Current Limits & Bottlenecks (`file:line`)

Both `src/selfhost/` and `selfhost-pure-gs/src/` share identical hard-coded `.rodata` and code+rodata arena ceilings:

| File & Line | Symbol / Check | Current Limit | Effect |
| --- | --- | --- | --- |
| `src/selfhost/record-emitter.gs:445`<br>`selfhost-pure-gs/src/record-emitter.gs:445` | `rs_publish_go` | `plen < 0 \|\| plen > 131072 \|\| rbase + plen > 1835008` | Hard **128 KiB** (`131,072 B`) `.rodata` pool cap; **1.75 MiB** (`1,835,008 B`) combined code+rodata ceiling |
| `src/selfhost/record-emitter.gs:114, 132`<br>`selfhost-pure-gs/src/record-emitter.gs:114, 132` | emission bounds | `h + el >= 1835008`, `h + ne0 >= 1835008` | Combined output buffer cap |
| `src/selfhost/record-emitter.gs:211-213`<br>`selfhost-pure-gs/src/record-emitter.gs:211-213` | `rs_emit_rodata_lea` | `d = (rbase + x) - (p + 7), b = 262144 + p` | Fixed `262,144` base offset for emitted RIP-relative `lea` (`op == 27`, line `307`) |
| `src/selfhost/record-emitter.gs:446`<br>`selfhost-pure-gs/src/record-emitter.gs:446` | `rs_publish_go` entry mask | `rs_rw(s, entry) & 2097151` | **21-bit** entry offset mask (`2,097,151 B`, just under 2 MiB) |
| `src/selfhost/record-emitter.gs:458-460`<br>`selfhost-pure-gs/src/record-emitter.gs:458-460` | `rs_after_span_go` | `rbase > 1835008` | Fails closed if code section exceeds `1,835,008 B` |
| `src/selfhost/record-elf-linker.gs:202`<br>`selfhost-pure-gs/src/record-elf-linker.gs:202` | ELF linker check (`m == 92001`) | `nb < 1 \|\| 8 + nb > ints_len(g) \|\| nb > 1835008` | Linker rejects any image larger than `1,835,008 B` |

## 2. Target Monolith Sizes vs. Current Pure-GS Cluster Inventory

Live measurements on `de3:/srv/projects/gs-code/`:

| Monolith | Bytes | Lines | Regex Quoted Spans (Raw -> Unique) | Prior AST String Dedup (`docs/W22_RODATA_SCALE_AND_SRC_MJS_RETIRE_PLAN.md`) | vs. `131,072 B` Cap |
| --- | --- | --- | --- | --- | --- |
| `src/cli.mjs` | `2,399,541` | `40,743` | `7,758` (`1,825,147 B`) -> `3,818` (`1,760,098 B`) | `222,621 B` -> `137,581 B` (`-40.5%`) | **`+6,509 B` OVER** |
| `src/evolution.mjs` | `1,862,391` | `35,214` | `5,571` (`1,303,380 B`) -> `2,840` (`1,283,782 B`) | `82,345 B` -> `51,730 B` (`-40.1%`) | Fits only after dedup |
| `src/mcp-stdio.mjs` | `1,480,101` | `24,530` | `7,498` (`1,144,925 B`) -> `5,363` (`1,127,799 B`) | `136,772 B` -> `111,008 B` (`-21.5%`) | Marginal (`-20,064 B` headroom) |

*Note:* Regex quoted-span counts include multiline JS template blocks and embedded comments/code strings, so they represent an upper bound; even using the tighter AST string-literal dedup figures, `src/cli.mjs` exceeds the current `131,072 B` `.rodata` cap.

**Current `selfhost-pure-gs/src-clusters/cli-mcp-bootstrap-preport/` snapshot (read-only):**
- `total_entries=1244` (`620` `.gs` = `1,100,945 B`, `621` `.elf` = `3,036,535 B`).
- Active sibling batches have progressed through `src/cli.mjs` (~16.5k lines), `src/evolution.mjs` (~8.4k lines), and `src/mcp-stdio.mjs` (~5.8k lines) as pure-GS leaf guard modules.

## 3. Minimal Bit-Exact `.rodata` Expansion & IR String Dedup Design

To lift the `.rodata` cap with **zero byte change** on existing small/medium programs (`THREE_GEN_FIXED_POINT_OK` preserved bit-for-bit):

1. **Keep existing buffer layout below `131,072 B` unchanged:**
   - Programs whose deduplicated `plen <= 131,072` and `rbase + plen <= 1,835,008` emit the exact same offsets, opcodes, and ELF64 layout.
2. **Raise S4/linker ceiling cleanly (Phase 2 patch, after W357+ releases lock):**
   - Lift `plen` cap in `rs_publish_go` (`record-emitter.gs:445`) from `131,072` (`128 KiB`) to `524,288` (`512 KiB`, `8 × 64 KiB` chunks).
   - Lift combined `rbase + plen` and linker `nb` ceiling (`record-emitter.gs:114, 132, 445, 460` and `record-elf-linker.gs:202`) from `1,835,008` (`1.75 MiB`) to `4,194,304` (`4 MiB`), matching `elf.gs:8,65` virtual alignment stride (`4194304`).
   - Widen entry mask in `record-emitter.gs:446` from 21-bit (`2097151`) to 22-bit (`4194303`) so entry offsets remain valid across the 4 MiB image.
   - Keep `rs_emit_rodata_lea` base `262144` intact because RIP-relative `disp32` already supports `±2 GiB`.
3. **Deterministic IR string deduplication (before `rs_publish_go`):**
   - Canonicalize each NUL-terminated `.rodata` literal by `(len, fnv1a_64)` in insertion order (first-seen wins, preserving deterministic layout).
   - Intern identical literals to the existing `rbase + offset` before emitting `op == 27` (`rs_emit_rodata_lea`), eliminating duplicate bytes across all 3 monoliths without altering runtime semantics.

## 4. Acceptance Gates & Rollback Plan

1. **Bit-exact fixed-point invariance:**
   - Run 3-generation self-host fixed-point check (`THREE_GEN_FIXED_POINT_OK`) before and after Phase 2 patch; existing S1–S5 ELFs must remain byte-identical (`SHA-256` unchanged).
2. **Synthetic `.rodata` stress gates (pure GS, zero-libc):**
   - `128 KiB` boundary (`plen == 131072`): `PASS`
   - `192 KiB` & `512 KiB` boundary (`plen == 196608`, `524288`): `PASS`
   - `512 KiB + 1 B` overflow (`plen == 524289`): fail-closed (`rs_bad(s)`)
   - Duplicate-string dedup test (`2 × 100 KiB` identical strings): final `.rodata <= 100 KiB + overhead`
3. **Repository gates:**
   - `gs_unified_master_gate.elf` (`43/43 PASS`, `manifests_fail=0`)
   - `gs_code_supreme_policy_gate_v2.elf` (`3/3 gates`, `mask=7`, `env -i PATH=""`)
4. **Rollback plan:**
   - Phase 2 edits are isolated to `record-emitter.gs` and `record-elf-linker.gs` (both tracked on `origin/main`). Single `git revert <phase2_sha>` restores `131,072 B / 1,835,008 B` immediately with zero untracked state.

## 5. Remaining Monolith Bulk-Retire Plan

1. **Wave A (post-Phase 2):** Compile deduplicated `src/evolution.mjs` pure-logic core (`~51.7 KiB` AST `.rodata`) and `src/mcp-stdio.mjs` (`~111.0 KiB` AST `.rodata`) directly as zero-libc ELF64 binaries and verify parity against existing `cli-mcp-bootstrap-preport/` guard ELFs.
2. **Wave B:** Compile deduplicated `src/cli.mjs` (`~137.6 KiB` AST `.rodata`, previously blocked by `+6,509 B` overflow) with `512 KiB` `.rodata` ceiling + IR string dedup.
3. **Wave C:** Switch live callers in `scripts/` and `integration/` to the pure-GS ELFs, verify `gs_unified_master_gate.elf` + `gs_code_supreme_policy_gate_v2.elf`, and retire the legacy `.mjs` monoliths cleanly in `origin/main`.
