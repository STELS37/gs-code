# Legacy Convergence Batch 21 (`b21`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b21/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside isolated worktree off `origin/main` (`821467d7`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_effect_schedule.elf` | `src/native-effect-schedule.mjs` | `8680` | `4c6bf56b269b737378ab03a993c2c1fc9cf550ff36d458a6f8cbea119e6e6042` | `True` | `0 / 0 / 0` | `<error-prefix\|is-valid-mode <m>\|conflicts <m1> <m2>>` |
| `bin/gs_native_exact_layout.elf` | `src/native-exact-layout.mjs` | `8784` | `59cbe9322f2ab0b915d7ded16b368dc1530864d707e6d5d1163e8b6963e391d2` | `True` | `0 / 0 / 0` | `<magnitude-bits <n>\|exact-limb-count <bits>\|is-scalar <t>\|default-bits\|default-count>` |
| `bin/gs_native_exact_matrix.elf` | `src/native-exact-matrix.mjs` | `8720` | `d6eed7dcaf5b787d60d09c73b21cd063d38b00041529f63c5cbf65ef373df2eb` | `True` | `0 / 0 / 0` | `<identity-diag <i> <j>\|dot2 <a1> <a2> <b1> <b2>\|matrix-size <w>>` |

## Verification Summary

- Batch 21 total size: `26,184 B` (`8,680 + 8,784 + 8,720`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B21_PARITY=36/36 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–21)

- Landed ELF64 replacements: `63` (`60 + 3`)
- Cumulative size: `718,536 B` (`692,352 + 26,184`)
- Combined parity tests: `874/874 PASS` (`838 + 36`)
