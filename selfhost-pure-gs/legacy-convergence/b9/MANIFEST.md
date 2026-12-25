# Legacy Convergence Batch 9 (`selfhost-pure-gs/legacy-convergence/b9`)

Deterministic standalone zero-libc ELF64 replacements for 3 uncovered pure-logic modules under `src/`, built against `selfhost-pure-gs/runtime/gs_rt_*.s` and verified under `env -i PATH=""`.

## Binaries

| Binary | Legacy Source | Size (B) | SHA-256 | CLI Contract | Verification |
|---|---|---:|---|---|---|
| `bin/gs_http_shapes.elf` | `src/http-shapes.mjs` | 12,224 | `197c552f5edc17d0655cd2c1b30dd91203965477479d2f0c9975caaca9ef21d5` | `<schema\|types\|kinds\|check-type <t>\|check-role <r>>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_coverage_catalog.elf` | `src/coverage-catalog.mjs` | 11,904 | `71ce631f99c31cc91afdc6714c36580a595d15c42da610cdbd3f6209b1933279` | `<input-schema\|output-schema\|receipt-keys\|test-keys\|file-keys>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |
| `bin/gs_native_call_admission.elf` | `src/native-call-admission.mjs` | 11,920 | `dfd5298aba8707f65d64586ffb658c0c5daf595ef60a9fbee56c967446258786` | `<method\|composition-schema\|claim\|default-max-work\|verify-max-work>` | `DET=true INTERP=0 DYN_SEC=0 NEEDED=0` |

## Totals & Gates

- **Batch 9**: 3 ELFs, `36,048 B`, `GS_LC_B9_PARITY=36/36 FAIL=0 p50=0.290ms`, `SHA256SUMS 3/3 OK`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`.
- **Cumulative (B1–B9)**: 27 ELFs, `326,552 B`, `371/371 PASS`.
