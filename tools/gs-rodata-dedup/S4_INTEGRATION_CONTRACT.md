# `S4_INTEGRATION_CONTRACT.md` — W22 Multi-Chunk `.rodata` Hooks for `src/selfhost/record-emitter.gs`

Target owner: `c_6ff90519f70f2ff8` (`src/selfhost/*.gs`). Verified standalone kernels in `tools/gs-rodata-dedup/`:
- `gs_rodata_dedup.elf` (`11,990 B`, `DET=true`, `INTERP=0 DYNAMIC=0`) — O(`in_len`) FNV-1a hash-interning packer & bit-exact round-trip verifier.
- `gs_rodata_chunk_gate.elf` (`DET=true`, `INTERP=0 DYNAMIC=0`) — 24/24 boundary (`65,535 / 65,536 / 65,537 / 524,288 / 524,289 B`) & `disp32` encoding verifier.

## 1. Exact `S4` Hook Points (`src/selfhost/record-emitter.gs`)

| Line | Function | Current Value | Required W22 Change |
| --- | --- | --- | --- |
| `211–214` | `rs_emit_rodata_lea(s, p, x, rbase)` | `d = (rbase + x) - (p + 7)`, `w0 = 0x058D48 + (b0_s8 << 24)`, `w1 = b1 + b2*256 + b3*65536 + 0x50000000` | **No encoding change required.** x86-64 `disp32` reaches `±2 GiB`; pass `x = chunk_idx * 65536 + off_in_chunk` (`0 <= chunk_idx < 8`). |
| `378–381` | `rs_publish_go(s, entry, g, pfrom, plen, rbase)` | `plen < 0 \|\| plen > 131072 \|\| rbase + plen > 1835008 ? rs_bad(s)` | Lift single-pool guard `131072` → **`524288`** (`65536 * 8`). Keep `rbase + plen <= 1835008` fail-closed (or raise total ceiling when linking `src/cli.mjs` > `1.3 MiB` code). |
| `383–386` | `rs_publish(s, entry, g)` | `pfrom = (4 + 5 * rs_get(g, 1)) + 2076` | Unchanged; feed pre-interned, NUL-terminated dedup pool from `S2`/`S3` (or `gs_rodata_dedup.elf` offset table). |

## 2. Verified Multi-Chunk Sizing (Live `gs_rodata_dedup.elf` Results)

| Target | Raw Pool (B) | Dedup+NUL Pool (B) | Saved (B / %) | Unique / Total Lits | 64 KiB Chunks |
| --- | ---: | ---: | ---: | ---: | ---: |
| `src/evolution.mjs` | `91,246` | `51,733` | `39,513` (43.3%) | `2,398 / 8,898` | `1` |
| `src/mcp-stdio.mjs` | `144,910` | `111,009` | `33,901` (23.4%) | `3,679 / 8,137` | `2` |
| `src/cli.mjs` | `240,502` | `137,948` | `102,554` (42.6%) | `5,074 / 17,438` | `3` |

## 3. Fail-Closed Guarantees
- `plen < 0` or `plen > 524288` (`chunk_count > 8`) → reject (`rs_bad(s)` in `S4`, `rc=3` in `gs_rodata_dedup.elf`).
- `rbase + plen > 1835008` → reject (`rs_bad(s)`).
- Literal count `>= 32,768` or probe window `64` saturated → reject (`rc=4`).
- Deterministic chunk ordering (first-seen order in canonical module sequence) preserves `DET=true` rebuilds.

## 4. Acceptance Gate After `S4` Edit
1. 2× rebuild of `S1–S5` yields identical SHA-256 (`DET=true`).
2. `env -i PATH="" tools/gs-rodata-dedup/gs_rodata_chunk_gate.elf` → `RODATA_CHUNK_GATE pass=24 fail=0 max_pool=524288 chnk=8 seg=1835008` (`rc=0`).
3. `selfhost-pure-gs/gates/abi-v2-live-e2e/run_abi_v2_live_e2e.sh` → `rc=0`.
