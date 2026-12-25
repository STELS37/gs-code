# Legacy Convergence Batch 27 (`b27`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b27/`, linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena}.s`, built and verified inside isolated worktree off `origin/main` (`e5e3450f`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_knowledge.elf` | `src/native-knowledge.mjs` | `8664` | `4429a3e8b564c32e578965d2854356322fc54bcd253f23ce0c59051813fd46b0` | `True` | `0 / 0 / 0` | `<knowledge-schema\|theorem-schema>` |
| `bin/gs_native_language_budget.elf` | `src/native-language-budget.mjs` | `8728` | `abc15b33dc29c965476d06ae9908f454f2548e5a273f53fec0743850160f966c` | `True` | `0 / 0 / 0` | `<error-prefix\|page-round <n>\|kv-page-bytes <h> <w> <p> <l>>` |
| `bin/gs_native_language_checkpoint.elf` | `src/native-language-checkpoint.mjs` | `8776` | `063f37f169151573354cf860f858d462f5a60820188e6c930d12576e19d452de` | `True` | `0 / 0 / 0` | `<schema\|error-prefix\|default-capacity\|default-max-entries\|is-valid-size <n>>` |

## Verification Summary

- Batch 27 total size: `26,168 B` (`8,664 + 8,728 + 8,776`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B27_PARITY=28/28 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–27)

- Landed ELF64 replacements: `81` (`78 + 3`)
- Cumulative size: `875,960 B` (`849,792 + 26,168`)
- Combined parity tests: `1,095/1,095 PASS` (`1,067 + 28`)
