# Legacy Convergence Batch 17 (`b17`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b17/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside isolated worktree off `origin/main` (`13160a3f`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_constructive_simplify.elf` | `src/native-constructive-simplify.mjs` | `8896` | `e5005f07f70a31bddf2844c867024d5f35026c86c2c5c77cf9c008fc40cd3a10` | `True` | `0 / 0 / 0` | `<max-env\|max-path-visits\|max-diff-nodes\|opposite <op>\|eval-int-cmp <op> <c>\|gcd <a> <b>\|ceil-div <a> <b>>` |
| `bin/gs_native_context_membership.elf` | `src/native-context-membership.mjs` | `8792` | `5ab5eb04c7b682031b62481256519ef9a0b49ecc847beef9e9eb5af23ee3f199` | `True` | `0 / 0 / 0` | `<schema\|graph-schema\|legacy-schema\|is-hash <s>\|is-mode <m>\|is-natural <s>>` |
| `bin/gs_native_context.elf` | `src/native-context.mjs` | `8760` | `f089124df97642a32446943f1d9bc2c3007589506db7fe58445e67b6d23d8518` | `True` | `0 / 0 / 0` | `<schema\|default-limit\|is-mode <m>\|is-transport <t>\|is-text <s>\|is-natural <s>>` |

## Verification Summary

- Batch 17 total size: `26,448 B` (`8,896 + 8,792 + 8,760`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B17_PARITY=61/61 FAIL=0 p50=0.287ms`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–17)

- Landed ELF64 replacements: `51` (`48 + 3`)
- Cumulative size: `613,512 B` (`587,064 + 26,448`)
- Combined parity tests: `709/709 PASS` (`648 + 61`)
