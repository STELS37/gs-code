# gs-code Staging Bundle #82

- **Directory:** `/tmp/gs-staging-src-bundle-82/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Gates:** `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` & `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- **Totals:** `3` cores (`next-244`–`next-246`), `16,768 B` ELF64, `6,257 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`, `NEEDED=0`, `HYG=1`, `ALL3=1`, `GATE_VERDICT=1`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Source script | Pure-GS `.gs` (`0644`) | `.elf` (`0755`) | `.gs` SHA-256 | `.elf` SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `next-244` | `native-syntax.mjs` | `src/gs_native_syntax_core.gs` (`1,767 B`) | `bin/gs_native_syntax_core.elf` (`4,784 B`) | `5e80e27ec5dd046f318cbbf0be45fa8115e8cb7445dea28eae35eb43eb5095bf` | `781e7f7199f9dd5e721ba1a932b67fedf8c4c24e308675db3b9b2dfe256a563e` |
| `next-245` | `native-value-coordinates.mjs` | `src/gs_value_coordinates_core.gs` (`1,791 B`) | `bin/gs_value_coordinates_core.elf` (`5,056 B`) | `0963a0f9a208e00a16b1ad68977ea5b97fac3f1cd5197306468ba59ac6d7e973` | `a19acdc181c4e8d599fb7a8617baee0fef0889f9dade1b61e5c72ff3c3301648` |
| `next-246` | `native-machine-plan.mjs` | `src/gs_machine_plan_core.gs` (`2,699 B`) | `bin/gs_machine_plan_core.elf` (`6,928 B`) | `6061e8905f050a7ca55c0be3465f6ea88ad6d622d3337ca527bac9061731e091` | `1168ec41dd622d29d32a096b3f22a60aa16afbcbbfd27fb741df4ce9f883f4ef` |
