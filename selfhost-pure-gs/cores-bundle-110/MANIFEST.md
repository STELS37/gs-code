# Bundle 108 — Pure-GS Zero-Libc Static ELF64 (`next-319..321`)

Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8`, `env -i PATH=""`).
Gates: repo-local `../bin/gs_bundle_gate.elf` + `../bin/gs_verify_all_3.elf` (with fallback to `/srv/projects/gs-code/selfhost-pure-gs/bin/`).

## Cores

### `next-319` — `native-unicode-nfc.mjs` (`187,721 B`, `6521fc885f724b0946211f10019237360115a60fc2dea2071804cbd8ad669b88`)
- Source: `src/gs_native_unicode_nfc_core.gs` (`1,967 B`, `f798ea3942abaad9e79deeca4477f066b7eab187b4835a07efa7dceae8131512`)
- Binary: `bin/gs_native_unicode_nfc_core.elf` (`7,376 B`, `6b41151bda464aabf32da331ed2849749552b0e59e23cd7320176d1bd1e76222`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure decision-tree export: `nfc_ccc_f0` (`f0`, codepoints `0..1471` exact canonical combining class tree).
- `smoke(0) = 0` (`768 -> 230`, `820 -> 1`, `1456 -> 10`).
- Lowering note: remaining NFC CCC/decomposition decision trees require stacked scalar partitions; full NFC string normalization requires `--regions` codepoint-array buffers.

### `next-320` — `native-source-arithmetic.mjs` (`200,396 B`, `580d1d62c5084d979d530f104b5fb11f435a335bb68f924147349d0970beb00e`)
- Source: `src/gs_native_source_arithmetic_core.gs` (`571 B`, `f1c21a896039fec2a0fe5fe8e4ec4ebb3c8295dac28317a89baf2ba0761e4ef6`)
- Binary: `bin/gs_native_source_arithmetic_core.elf` (`2,880 B`, `c68d206c4e5e74175ddf26a6319d73605344e16a9ba310b6083a0a7587823a4d`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure layout exports: `sa_compiler_total` (`f376`: `235*p0+3444`), `sa_selection_base` (`f111`: `33*p0+3260`), `sa_selection_words` (`f373`: `40`), `sa_arithmetic_base` (`f374`: `33*p0+3300`), `sa_code_base` (`f375`: `69*p0+3380`).
- `smoke(0) = 3444`.
- Region-lowering note: `sa_lower_template` (`f371`) and full compiler lowering require `--regions` int/byte-array buffers (`ints_get`/`ints_set`/`iterate`).

### `next-321` — `native-source-link.mjs` (`309,342 B`, `dce37efd7a4c1317ff1193e8a0d33382c76eee891d42df9f6dcb39293d141560`)
- Source: `src/gs_native_source_link_core.gs` (`646 B`, `1271ade19d2e2c6d7a0e4525a947a793b94ecf7c4b57632f6ac7749ec5b01780`)
- Binary: `bin/gs_native_source_link_core.elf` (`3,104 B`, `dc9301c02ccbf97a29d385448199e19c7d923ad32907ed435da9b8cab0e9d54b`, `DET=true`, `ELF64`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`)
- Lowered pure layout exports: `sl_total` (`f608`: `143*p0+7736883`), `sl_parse_base` (`f375`: `69*p0+3380`), `sl_inventory_base` (`f604`: `89*p0+3403`), `sl_expansion_base` (`f605`: `126*p0+3476`), `sl_code_base` (`f606`: `143*p0+2297331`), `sl_code_words` (`f607`: `5439552`).
- `smoke(0) = 7736883`.
- Region-lowering note: `sl_expand_chunk` (`f602`) and full multi-module linking require `--regions` int/byte-array buffers (`ints_get`/`ints_set`/`iterate`).

Totals: `3,184 B` `.gs` / `13,360 B` ELF64 (`3/3` static zero-libc ELF64, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`).
