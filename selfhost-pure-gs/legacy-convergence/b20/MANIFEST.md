# Legacy Convergence Batch 20 (`b20`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b20/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside isolated worktree off `origin/main` (`ee69c65e`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_diagnostics.elf` | `src/native-diagnostics.mjs` | `8704` | `15c9bf0d09289a3b83b749c7294753619486f4bfe6d4c84c2930d7f88c536de6` | `True` | `0 / 0 / 0` | `<type-alias <name>>` |
| `bin/gs_native_difference.elf` | `src/native-difference.mjs` | `8760` | `f9407032d29a1805a9420a74d910d903899d4b17e4c08e2fe292328c17eefdb7` | `True` | `0 / 0 / 0` | `<vertices <width>\|is-diff-coeff <c>\|status-unsat\|classify-zero-row <b>>` |
| `bin/gs_native_edit_session.elf` | `src/native-edit-session.mjs` | `8728` | `b6b3eb3303b8e0088ef0bb8abeb3c02732b3017fdffe6fe7735970ab275957c6` | `True` | `0 / 0 / 0` | `<default-page\|page-end <offset> <limit>\|is-page-param <s>>` |

## Verification Summary

- Batch 20 total size: `26,192 B` (`8,704 + 8,760 + 8,728`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B20_PARITY=44/44 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–20)

- Landed ELF64 replacements: `60` (`57 + 3`)
- Cumulative size: `692,352 B` (`666,160 + 26,192`)
- Combined parity tests: `838/838 PASS` (`794 + 44`)
