# Legacy Convergence Batch 22 (`b22`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b22/`, linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena}.s`, built and verified inside isolated worktree off `origin/main` (`abe8b322`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_execution_knowledge.elf` | `src/native-execution-knowledge.mjs` | `8736` | `e7b7ab2f659f9b4fd4867f31e1fd2fc04a4ef206c45783cac03caf4f7d7fcd55` | `True` | `0 / 0 / 0` | `<schema\|error-prefix\|is-valid-id <hex>\|is-valid-time <ms>>` |
| `bin/gs_native_expression_graph.elf` | `src/native-expression-graph.mjs` | `8752` | `75986186e74d2d5560cf6e4759414e53c9dfdfec6432fd3b198d5c546f4c2878` | `True` | `0 / 0 / 0` | `<schema\|error-prefix\|cycle-error\|is-commutative-op <op>>` |
| `bin/gs_native_fixed_projection.elf` | `src/native-fixed-projection.mjs` | `8704` | `b37f0abfb6bcb426beebf8af6af88f1fac4cd830566e4f13d0355240a3eaaf6b` | `True` | `0 / 0 / 0` | `<error-prefix\|is-scalar <t>\|default-leaf <t>\|cache-limit>` |

## Verification Summary

- Batch 22 total size: `26,192 B` (`8,736 + 8,752 + 8,704`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B22_PARITY=40/40 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–22)

- Landed ELF64 replacements: `66` (`63 + 3`)
- Cumulative size: `744,728 B` (`718,536 + 26,192`)
- Combined parity tests: `914/914 PASS` (`874 + 40`)
