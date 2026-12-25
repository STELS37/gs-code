# Legacy Convergence Batch 24 (`b24`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b24/`, linking `selfhost-pure-gs/runtime/gs_rt_{fs,proc,arena}.s`, built and verified inside isolated worktree off `origin/main` (`554dcea7`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_http.elf` | `src/native-http.mjs` | `8760` | `7b86e3a026e132c8154b975ecf9493ee645d2bfab9e75ee90eb2a559b453f0c6` | `True` | `0 / 0 / 0` | `<asset-mime\|is-asset <path>>` |
| `bin/gs_native_index_search.elf` | `src/native-index-search.mjs` | `8720` | `2946a09c1291f20387ad8a17e223ec17959086bf50da4fd8f4b4ab0e99e27b53` | `True` | `0 / 0 / 0` | `<window-bytes\|request-words\|max-requests\|valid-entry-bytes <n>\|valid-rows <n>>` |
| `bin/gs_native_integer_arena.elf` | `src/native-integer-arena.mjs` | `8728` | `88bacb4565d558fe17687bc2131e2e05543d59ced19cf0f7fdc8267302c296d9` | `True` | `0 / 0 / 0` | `<error-prefix\|cmp-code <op>\|logic-code <op>\|is-scalar <t>>` |

## Verification Summary

- Batch 24 total size: `26,208 B` (`8,760 + 8,720 + 8,728`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B24_PARITY=44/44 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–24)

- Landed ELF64 replacements: `72` (`69 + 3`)
- Cumulative size: `797,384 B` (`771,176 + 26,208`)
- Combined parity tests: `993/993 PASS` (`949 + 44`)
