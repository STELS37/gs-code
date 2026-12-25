# gs-code Staging Bundle #78

- **Directory:** `/tmp/gs-staging-src-bundle-78/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Gates:** `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` & `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- **Totals:** `3` cores (`next-232`–`next-234`), `14,672 B` ELF64, `4,830 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`, `NEEDED=0`, `HYG=1`, `ALL3=1`, `GATE_VERDICT=1`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Source script | Pure-GS `.gs` (`0644`) | `.elf` (`0755`) | `.gs` SHA-256 | `.elf` SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `next-232` | `adapters/typescript-fragments.mjs` | `src/gs_typescript_fragments_core.gs` (`1,777 B`) | `bin/gs_typescript_fragments_core.elf` (`4,736 B`) | `be6a9628a1363f0cfc68092eee5c6dfa188729f749e22128107c6b4297223606` | `9625d0cc0d759e4a03e7e7baea42af2d4bfd8853cef23c2d3446756b2978fa56` |
| `next-233` | `native-machine-linux-domain.mjs` | `src/native_machine_linux_domain_core.gs` (`1,405 B`) | `bin/native_machine_linux_domain_core.elf` (`4,416 B`) | `ccde0520e64dee400c5d2cf779dd88a23a2e0675ccd6971de9745bb9c00e44d9` | `bcaa5a24d78ed9eccd0c8fc016d16c9ee9aa932aeb0f140411841976cecf66c6` |
| `next-234` | `coverage-catalog.mjs` | `src/gs_coverage_catalog_core.gs` (`1,648 B`) | `bin/gs_coverage_catalog_core.elf` (`5,520 B`) | `19c21a4a75e09a990121854a9fcfdf15186bd4421112706a43fe2acf5f894f6b` | `2e0211a415b169bbd98052fa73426c56639d0287b4a0d2329d19f10fe2e6b8dc` |
