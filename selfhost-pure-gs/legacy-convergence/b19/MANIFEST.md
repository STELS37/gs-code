# Legacy Convergence Batch 19 (`b19`)

Deterministic standalone zero-libc ELF64 replacements under `selfhost-pure-gs/legacy-convergence/b19/`, linking `selfhost-pure-gs/runtime/gs_rt_*.s`, built and verified inside isolated worktree off `origin/main` (`0be6f587`).

## Binaries

| Binary | Source module | Size (B) | SHA-256 | DET | INTERP / DYN_SEC / NEEDED | CLI |
| --- | --- | ---: | --- | --- | --- | --- |
| `bin/gs_native_dense_fusion.elf` | `src/native-dense-fusion.mjs` | `8712` | `2d6324bb8774c6e404bc90f8555a550c697fb2ecbac65e1cc5bfa1c98e093df2` | `True` | `0 / 0 / 0` | `<is-ring-op <op>\|is-scalar-type <t>\|default-first-capture\|default-clock-pos>` |
| `bin/gs_native_deployment.elf` | `src/native-deployment.mjs` | `8808` | `c30f12f3d7d2efcf65be3ed5eb61f9b100c5198db2b3ec9795db9e1ded700af8` | `True` | `0 / 0 / 0` | `<schema\|store-schema\|payload-type\|is-content-hash <s>\|is-revision <s>\|is-text <s>>` |
| `bin/gs_native_device_placement.elf` | `src/native-device-placement.mjs` | `8760` | `1e8ab6999309169fa12890b72c2de74b79b345a72e82e043e91548f19903333f` | `True` | `0 / 0 / 0` | `<default-max-states\|is-size <s>\|is-name <s>\|add-extent <a> <b>>` |

## Verification Summary

- Batch 19 total size: `26,280 B` (`8,712 + 8,808 + 8,760`)
- `SHA256SUMS`: `3/3 OK`
- Differential parity & fail-closed negative tests (`env -i PATH=""`): `GS_LC_B19_PARITY=36/36 FAIL=0`
- `JS_MJS_COUNT=0`
- `MCPBACKUP_COUNT=0`

## Cumulative Progress (Batches 1–19)

- Landed ELF64 replacements: `57` (`54 + 3`)
- Cumulative size: `666,160 B` (`639,880 + 26,280`)
- Combined parity tests: `794/794 PASS` (`758 + 36`)
