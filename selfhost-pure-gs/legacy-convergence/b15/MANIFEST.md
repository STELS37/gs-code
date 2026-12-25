# Legacy Convergence Batch 15 (`b15`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b15/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside detached worktree off `origin/main` (`1448da8c`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_computation.elf` | `src/native-computation.mjs` | `13200` | `8dc25d847cce7d4c2e6bed5821e86cf36eaa9b6ec521f8e1e2c5908328e8675d` | `True` | `0 / 0 / 0` | `<var-proj\|call-proj\|is-bool-cmp <op>\|is-region-cmp <op>>` |
| `bin/gs_native_condition_opt.elf` | `src/native-condition-opt.mjs` | `13248` | `5655cfde04e78b62e625aa9e935bec2da93dbc88f335c8cc91897e1398ff0614` | `True` | `0 / 0 / 0` | `<is-numeric <t>\|is-comparison <op>\|weight <op>\|max-work>` |
| `bin/gs_native_constructive_affine.elf` | `src/native-constructive-affine.mjs` | `13192` | `eb865f1b330d0d9a63c8b05c8fc0b3fc7d2b486571610b23d1b3cee7db00de2e` | `True` | `0 / 0 / 0` | `<max-component-vars\|max-constraints\|max-new-pairs>` |

## Verification Summary

- Batch 15 total size: `39,640 B` (`13,200 + 13,248 + 13,192`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B15_PARITY=36/36 FAIL=0 p50=0.323ms`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–15)

- Landed ELF64 replacements: `45` (`42 + 3`)
- Cumulative size: `547,384 B` (`507,744 + 39,640`)
- Combined parity tests: `609/609 PASS` (`573 + 36`)
