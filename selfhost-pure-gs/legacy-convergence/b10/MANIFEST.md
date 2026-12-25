# Legacy Convergence Batch 10 (`selfhost-pure-gs/legacy-convergence/b10`)

Deterministic standalone zero-libc ELF64 replacements for 3 uncovered pure-logic modules under `src/`, built against `selfhost-pure-gs/runtime/gs_rt_*.s` and verified under `env -i PATH=""`.

## Binaries

| Binary | Legacy Source | Size (B) | SHA-256 | CLI Contract | Verification |
|---|---|---:|---|---|---|
| `bin/gs_native_affine.elf` | `src/native-affine.mjs` | 11,920 | `09ebe6aefc5264e3a0631fe1bab7a3568832826893b4693b177bf44e5bda97fe` | `<slots\|unit\|grid\|is-exact-int <s>>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_append.elf` | `src/native-append.mjs` | 11,680 | `9ccdb80b07355e647571b16b1fa8d3d02621ba3b9ef9506abbad2a71dc4c3be6` | `<result-type\|ops\|guard-op\|indexed-reads>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_contracts.elf` | `src/contracts.mjs` | 11,896 | `bd41a5cfa6fb9a5be7904b9b19e012e6d4b70fc19c109c98f9edc32255eb5aeb` | `<types\|max-depth\|is-id <s>\|is-type <s>>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |

## Totals & Gates

- **Batch 10**: 3 ELFs, `35,496 B`, `GS_LC_B10_PARITY=53/53 FAIL=0 p50=0.317ms`, `SHA256SUMS 3/3 OK`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- **Cumulative (B1–B10)**: 30 ELFs, `362,048 B`, `424/424 PASS`.
