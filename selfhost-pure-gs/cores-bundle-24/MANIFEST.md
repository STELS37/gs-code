# Pure-GS Staging Bundle #24

- **Location**: `/tmp/gs-staging-src-bundle-24/` (host `de3`)
- **Compiler**: `stack101-s3-unblock/gen4` (zero libc, static ELF64, `PT_INTERP=0`, `PT_DYNAMIC=0`)
- **Totals**: `17,616 B` ELF64 (3 binaries, `chmod 755`), `10,196 B` pure-GS source (3 files, `chmod 644`)
- **Hygiene**: `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`, `SHA256SUMS` (`6/6 OK`)

## Included Cores

| Staging Dir | Binary | ELF64 Bytes | ELF64 SHA-256 | Source | `.gs` Bytes | `.gs` SHA-256 | ABI |
| --- | --- | ---: | --- | --- | ---: | --- | --- |
| `next-55` | `bin/gs_source_translation_core.elf` | `5,328` | `511c236bf55986fd701d5a2196ea15e9a93bd16b1557af0652926c63a70c52a7` | `src/gs_source_translation_core.gs` | `3,151` | `575bd3356a460e19152632531ed0f64967dc4a0bed9edf549c51723e87d75c20` | `<8q -> <q` |
| `next-56` | `bin/gs_exact_layout_core.elf` | `5,984` | `0295125dcfa1d3d59de4e4ae752cbdd47e570505f28c52995857f4fc5a159964` | `src/gs_exact_layout_core.gs` | `3,455` | `44289b5fb3a0eb38728c682b70fc1e03b9ad2c758016b1d5b58e56e46daeb9e1` | `<8q -> <q` |
| `next-57` | `bin/gs_sequence_delta_core.elf` | `6,304` | `cb548413ac688133f44137cd755fffbc8fe3a8bfa0a23325accbdc2318a9d6b2` | `src/gs_sequence_delta_core.gs` | `3,590` | `d0a119160a8b91a5fa6d08826992bc0136d163842b79a3003e3f5e6cb37bda12` | `<16q -> <q` |
