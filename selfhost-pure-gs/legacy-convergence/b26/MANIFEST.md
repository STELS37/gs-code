# Legacy Convergence Batch 26 (`b26`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b26/`, linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena}.s`, built and verified inside isolated worktree off `origin/main` (`9c053f02`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_journal_object_pages.elf` | `src/native-journal-object-pages.mjs` | `8768` | `ea7a2e0dd55bb781824db23c59f042e4898c878e623ede85d4674be3e675a107` | `True` | `0 / 0 / 0` | `<magic\|page-size\|header-size\|index-size\|min-objects\|object-field <kind>>` |
| `bin/gs_native_journal_pack.elf` | `src/native-journal-pack.mjs` | `8664` | `c06ebc3635bf2f72b08d85e2b5399e1d0e1ecd079d2f81fe8a4419821c8c9192` | `True` | `0 / 0 / 0` | `<magic\|paged-magic\|pack-size\|header-size\|index-size>` |
| `bin/gs_native_keyed_presentation.elf` | `src/native-keyed-presentation.mjs` | `8680` | `4a19791b5f37b0d6eaacf3f20b53e9a0abcecb19a29b21907a599bb687deb161` | `True` | `0 / 0 / 0` | `<error-prefix\|is-valid-key <k>\|occurrence-id <id> <k>>` |

## Verification Summary

- Batch 26 total size: `26,112 B` (`8,768 + 8,664 + 8,680`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B26_PARITY=34/34 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–26)

- Landed ELF64 replacements: `78` (`75 + 3`)
- Cumulative size: `849,792 B` (`823,680 + 26,112`)
- Combined parity tests: `1,067/1,067 PASS` (`1,033 + 34`)
