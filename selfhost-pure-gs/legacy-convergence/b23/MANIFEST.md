# Legacy Convergence Batch 23 (`b23`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b23/`, linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena}.s`, built and verified inside isolated worktree off `origin/main` (`49ba2c48`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_fold_parallel.elf` | `src/native-fold-parallel.mjs` | `8832` | `c087a44d4fe26a75fdd4a02313e567bf1f8f2928fffefadbbec7ce7de8552a8f` | `True` | `0 / 0 / 0` | `<error-prefix\|string-bytes <n>\|per-worker-overhead\|reduction>` |
| `bin/gs_native_fold_synthesis.elf` | `src/native-fold-synthesis.mjs` | `8816` | `ab259fd485cc2ea6b1ed74d875a1134cdd57d1fa3b30bc261eed16b773b627e1` | `True` | `0 / 0 / 0` | `<schema\|proof-id\|basis-budget\|compose-mult <x> <z>\|apply-affine <a> <x> <y>>` |
| `bin/gs_native_formula_checker.elf` | `src/native-formula-checker.mjs` | `8800` | `ee6aadd5068105d599d326a6868114f350f92e6d2f4dc1b8607abb65b5ef3437` | `True` | `0 / 0 / 0` | `<limit <k>\|workspace-cells <w> <n> <e> <b> <r>>` |

## Verification Summary

- Batch 23 total size: `26,448 B` (`8,832 + 8,816 + 8,800`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B23_PARITY=35/35 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–23)

- Landed ELF64 replacements: `69` (`66 + 3`)
- Cumulative size: `771,176 B` (`744,728 + 26,448`)
- Combined parity tests: `949/949 PASS` (`914 + 35`)
