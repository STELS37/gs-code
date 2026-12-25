# Legacy Convergence Batch 13 (`b13`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b13/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside detached worktree off `origin/main` (`79598bb5`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_binary_store.elf` | `src/native-binary-store.mjs` | `11800` | `cbcfd2564ad8dabf669cd71dd9deb99cca49c480a9a515c491d782572649c39b` | `True` | `0 / 0 / 0` | `<is-digest <v>\|is-size <v>>` |
| `bin/gs_native_binding_trace.elf` | `src/native-binding-trace.mjs` | `11576` | `cdcbfd0c50bcefb7e48c34cafc2af668ad4d2bbf6a694466a6ffde965b12d78f` | `True` | `0 / 0 / 0` | `<default-section\|trace-mode\|param-kind>` |
| `bin/gs_native_collaboration.elf` | `src/native-collaboration.mjs` | `11696` | `b17a579bc1af825f8c9b981bdb396eb6142841b3a8ebaeb2bfd14dbbfdff0a96` | `True` | `0 / 0 / 0` | `<search-fields\|max-iterations\|brief-statuses>` |

## Verification Summary

- Batch 13 total size: `35,072 B` (`11,800 + 11,576 + 11,696`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B13_PARITY=33/33 FAIL=0 p50=0.795ms`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–13)

- Landed ELF64 replacements: `39` (`36 + 3`)
- Cumulative size: `468,144 B` (`433,072 + 35,072`)
- Combined parity tests: `522/522 PASS` (`489 + 33`)
