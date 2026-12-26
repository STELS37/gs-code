# RODATA_SCALE_W22_ARENA_CONTRACT — Phase 3 Contract Spec & Gate

- **Task:** `GS-PILLAR1-W22-ARENA-CONTRACT-AND-BIT21-SAFE-SCALE-P3`
- **Date:** 2026-12-26
- **Baseline:** `origin/main @ aa17ebc6eafe` (`record-emitter.gs:445` `plen <= 524288`, `sha256=47c8f532557251676076b10d9d1fe1bac57c1b8995ff69b4401083f5dbaa5e78`)
- **Gate Artifact:** `selfhost-pure-gs/gates/rodata-scale-gate/rodata_scale_contract_gate.{gs,elf}` (`21901 B`, `sha256=5faf0e8c47b7d73a142f855af711825078b60c4c9258a0b0fc00bf0603e078bd`, `DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)

## 1. Protected Bit-21 Layout & Arena ABI Contract

1. **Instruction Word Packing (`src/selfhost/record-emitter.gs:437`):**
   - Bits `[20:0]` (`mask = 2097151`): instruction offset `p` (`0 <= p <= 2,097,151`).
   - Bit `21` (`(raw >> 21) & 1`): short-branch skip flag `sk`.
   - Bits `[23:22]` (`(raw >> 22) & 3`): relocation/flag field `dr`.
   - Expanding `2097151 -> 4194303` would corrupt `sk`; contract gate fails closed (`rc=1`, `reason=bit21_collision`) on any `p >= 2,097,152`.
2. **Arena Size Invariant (`record-emitter.gs:445,512`, `record-elf-linker.gs:199,202`):**
   - External caller allocation is fixed at `ints_len(s) == 2,097,152` (`--geo 2097152,1048576,0` in `scripts/verify-pure-gs-revolution.sh:347`).
   - Output buffer starts at `262,144`, leaving exactly `1,835,008 B` (`262,144 + 1,835,008 == 2,097,152`) for code + `.rodata`.
   - `.rodata` pool cap is `plen <= 524,288 B` (`512 KiB`, 4× lift from `131,072 B`); `rbase + plen <= 1,835,008 B` prevents OOB writes without modifying live `gs_driver_p3.elf`.

## 2. Real Monolith Measurements vs. `512 KiB` Ceiling

| Monolith | File Bytes | Lines | Quoted Strings (Raw -> Unique NUL-terminated) | Canonical AST Dedup `.rodata` | vs. Old `128 KiB` | Headroom under `512 KiB` | Max Code `rbase` Left (`<= 1,835,008`) |
| --- | ---: | ---: | --- | ---: | --- | ---: | ---: |
| `src/cli.mjs` | `2,399,541` | `40,743` | `17,578` (`245,996 B`) -> `5,025` (`143,868 B`) | `137,581 B` | `+6,509 B` OVER | **`+386,707 B`** | `1,697,427 B` |
| `src/mcp-stdio.mjs` | `1,480,101` | `24,530` | `8,184` (`149,646 B`) -> `3,657` (`115,654 B`) | `111,008 B` | `-20,064 B` | **`+413,280 B`** | `1,724,000 B` |
| `src/evolution.mjs` | `1,862,391` | `35,214` | `8,957` (`90,892 B`) -> `2,371` (`51,235 B`) | `51,730 B` | `-79,342 B` | **`+472,558 B`** | `1,783,278 B` |

## 3. Contract Gate Verification (`env -i PATH=""`, `12/12 PASS`)

- `--selftest` -> `rc=0` (`RODATA_SCALE_CONTRACT_GATE_SELFTEST=PASS checks=14/14 fail=0`)
- `--check 137581 262144 137581` / `111008` / `51730` / `524288 1310720 2097151` -> `rc=0`
- Fail-closed negative cases: `plen=524289` (`rc=1`, `reason=plen_bounds`), `rbase+plen=1863840` (`rc=1`, `reason=arena_overflow`), `p=2097152` (`rc=1`, `reason=bit21_collision`), `--bogus` / non-numeric / missing arg (`rc=2`, `BAD_ARG`).
