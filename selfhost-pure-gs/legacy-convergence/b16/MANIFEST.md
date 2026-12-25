# Legacy Convergence Batch 16 (`b16`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b16/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside detached worktree off `origin/main` (`78fcbc1e`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_constructive_difference.elf` | `src/native-constructive-difference.mjs` | `13224` | `2971c8d63e09287883c8ef5e46083a4cb2403279429fee9a4b733acb72ba07e1` | `True` | `0 / 0 / 0` | `<min <a> <b>\|add <a> <b>\|sub <a> <b>\|neg <a>>` |
| `bin/gs_native_constructive_linear.elf` | `src/native-constructive-linear.mjs` | `13240` | `4f4ee760a9aa049e523b150dc19ae1fdda3f68af95fc2ee32808b176f504e634` | `True` | `0 / 0 / 0` | `<gcd <a> <b>\|floor-div <a> <b>\|max <a> <b>>` |
| `bin/gs_native_constructive.elf` | `src/native-constructive.mjs` | `13216` | `bdabb7b93b60fcfc21bc9fadfcf978824919b61e76fd9528a39d8756f3042469` | `True` | `0 / 0 / 0` | `<min-fields\|is-bool-lit <v>\|invert <v>\|both <a> <b>\|either <a> <b>>` |

## Verification Summary

- Batch 16 total size: `39,680 B` (`13,224 + 13,240 + 13,216`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B16_PARITY=39/39 FAIL=0 p50=0.292ms`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–16)

- Landed ELF64 replacements: `48` (`45 + 3`)
- Cumulative size: `587,064 B` (`547,384 + 39,680`)
- Combined parity tests: `648/648 PASS` (`609 + 39`)
