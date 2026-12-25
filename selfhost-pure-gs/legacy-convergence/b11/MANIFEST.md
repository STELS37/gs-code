# Legacy Convergence Batch 11 (`selfhost-pure-gs/legacy-convergence/b11`)

Deterministic standalone zero-libc ELF64 replacements for 3 uncovered pure-logic modules under `src/`, built against `selfhost-pure-gs/runtime/gs_rt_*.s` and verified under `env -i PATH=""`.

## Binaries

| Binary | Legacy Source | Size (B) | SHA-256 | CLI Contract | Verification |
|---|---|---:|---|---|---|
| `bin/gs_native_arithmetic_cost.elf` | `src/native-arithmetic-cost.mjs` | 12,000 | `b28df01deb15ec299b109438a2093cfd9d658dd630e3533bec8e51c98bfedd04` | `<schema\|target\|ops\|limb-bits\|check-limb <bits>>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_checkpoint_query.elf` | `src/native-checkpoint-query.mjs` | 12,152 | `cfb8899d277c20e97f32df12ae2492b7d2a57b7b1b56ac5788e64b7557dde414` | `<field-types\|check-field-type <t>\|commit-name <n>>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_chunk_membership.elf` | `src/native-chunk-membership.mjs` | 11,760 | `0e71379620684743f76a762ee2836cdcdd138dea96c5e29421acfcc6a28e113e` | `<header-bytes\|entry-bytes\|cell-bytes\|stats-fields>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |

## Totals & Gates

- **Batch 11**: 3 ELFs, `35,912 B`, `GS_LC_B11_PARITY=39/39 FAIL=0 p50=0.286ms`, `SHA256SUMS 3/3 OK`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- **Cumulative (B1–B11)**: 33 ELFs, `397,960 B`, `463/463 PASS`.
