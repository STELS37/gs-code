# Legacy Convergence Batch 25 (`b25`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b25/`, linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena}.s`, built and verified inside isolated worktree off `origin/main` (`a68e3f72`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_integer_box.elf` | `src/native-integer-box.mjs` | `8776` | `f58c02e527fd3f9ccb5e1d5b3a4284a5c2f708310c5bf70bbaf97c9ecaadc19d` | `True` | `0 / 0 / 0` | `<flip-op <op>\|is-box-op <op>\|clamp-min <a> <b>\|clamp-max <a> <b>>` |
| `bin/gs_native_journal_index.elf` | `src/native-journal-index.mjs` | `8736` | `bc2e7317f6083fd0d202c1a6ba0459fae9e2af93a136d2a2a5f1d85393029c96` | `True` | `0 / 0 / 0` | `<error-prefix\|is-hash <hex>\|is-natural <n>\|default-min-records\|default-proof-min-bytes>` |
| `bin/gs_native_journal.elf` | `src/native-journal.mjs` | `8784` | `a99db0c4bc97265cb0731946ebb8dbefc2f27812e3c79ba1092bce07b1f15b55` | `True` | `0 / 0 / 0` | `<schema\|checkpoint-schema\|retired-schema\|conflict-error\|is-hash <hex>>` |

## Verification Summary

- Batch 25 total size: `26,296 B` (`8,776 + 8,736 + 8,784`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B25_PARITY=40/40 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–25)

- Landed ELF64 replacements: `75` (`72 + 3`)
- Cumulative size: `823,680 B` (`797,384 + 26,296`)
- Combined parity tests: `1,033/1,033 PASS` (`993 + 40`)
