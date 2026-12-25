# Legacy Convergence Batch 14 (`b14`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b14/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside detached worktree off `origin/main` (`136aff30`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_collection_opt.elf` | `src/native-collection-opt.mjs` | `13184` | `1be1a697b2a6417e4a5b91d39779d72277db564399770209ef9ad1fd3d3e1d48` | `True` | `0 / 0 / 0` | `<key-type <t>\|pred-op <op>\|fold-kind <k>>` |
| `bin/gs_native_components.elf` | `src/native-components.mjs` | `13208` | `214c4043cfdd66ccdccd1c2414f92168564f49bf02f9d651fc55efbab7fc1f9f` | `True` | `0 / 0 / 0` | `<schema\|binding-schema\|slot <n>>` |
| `bin/gs_native_compose_repair.elf` | `src/native-compose-repair.mjs` | `13208` | `6c977f648f68a4cd8d877ea3fd20ac638e0e49d0e45363463a1aa8e55722303c` | `True` | `0 / 0 / 0` | `<bin-op <op>\|flip-op <op>>` |

## Verification Summary

- Batch 14 total size: `39,600 B` (`13,184 + 13,208 + 13,208`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B14_PARITY=51/51 FAIL=0 p50=0.294ms`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–14)

- Landed ELF64 replacements: `42` (`39 + 3`)
- Cumulative size: `507,744 B` (`468,144 + 39,600`)
- Combined parity tests: `573/573 PASS` (`522 + 51`)
