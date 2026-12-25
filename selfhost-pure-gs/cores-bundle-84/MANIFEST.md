# gs-code Staging Bundle #84

- **Directory:** `/tmp/gs-staging-src-bundle-84/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Gates:** `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` & `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- **Totals:** `3` cores (`next-250`–`next-252`), `19,856 B` ELF64, `7,089 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`, `NEEDED=0`, `HYG=1`, `ALL3=1`, `GATE_VERDICT=1`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Source script | Pure-GS `.gs` (`0644`) | `.elf` (`0755`) | `.gs` SHA-256 | `.elf` SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `next-250` | `native-ordered-page.mjs` | `src/gs_ordered_page_core.gs` (`1,441 B`) | `bin/gs_ordered_page_core.elf` (`5,648 B`) | `9902a0526d087e9e9111222871e461e42a7acc0148e5b0ff7dc7a4cd06ea0d5c` | `440de60595811470172f1d7a73764976e8a29f1436f2ea777a9fdbe4bf5e945b` |
| `next-251` | `impact.mjs` | `src/gs_impact_core.gs` (`2,888 B`) | `bin/gs_impact_core.elf` (`6,656 B`) | `9f8fe6db7626924342b22410697cea59495158ab9af0981f8f041cc68700bc2b` | `b668867e69ed18f5c4870222ffde144c24aa1b6b5bd4822efae40a1dcc0ad92e` |
| `next-252` | `ordered-records.mjs` | `src/gs_ordered_records_core.gs` (`2,760 B`) | `bin/gs_ordered_records_core.elf` (`7,552 B`) | `5c113adf203d80e57584846d731588677dd451eed3d5c71e2dd78225b08214f9` | `6b0531589880e1152aab9369a576be3e1b09f90a2920a45dbe779a5cd5b958a4` |
