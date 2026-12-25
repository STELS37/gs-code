# gs-code Staging Bundle #77

- **Directory:** `/tmp/gs-staging-src-bundle-77/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Gates:** `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` & `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- **Totals:** `3` cores (`next-229`–`next-231`), `18,384 B` ELF64, `6,219 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`, `NEEDED=0`, `HYG=1`, `ALL3=1`, `GATE_VERDICT=1`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Source script | Pure-GS `.gs` (`0644`) | `.elf` (`0755`) | `.gs` SHA-256 | `.elf` SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `next-229` | `native-record-demand.mjs` | `src/gs_record_demand_core.gs` (`1,452 B`) | `bin/gs_record_demand_core.elf` (`5,104 B`) | `53a2bc13ad539680dfe7ef62a51c50e5059b089fc96e4fba77722699e6392a86` | `c7b1e53ff0704eda71d5d197b3d1b7fa6ef5f120ba49b72a4c39e26af90d6ac9` |
| `next-230` | `native-vector.mjs` | `src/gs_native_vector_core.gs` (`3,306 B`) | `bin/gs_native_vector_core.elf` (`8,224 B`) | `115423f6a5c0243b61da1d7615aea31fcee8bb541e4a20575d3e5d9dde6cb1fc` | `2d2f11dcf08e5d42aad977df71678f6616587451bc49ad06b447fd640fb075de` |
| `next-231` | `native-difference.mjs` | `src/gs_native_difference_core.gs` (`1,461 B`) | `bin/gs_native_difference_core.elf` (`5,056 B`) | `beab4f5b998621f740d59cc19e9a23b517e159b6d5eb50edbe7a0fe5e06a3a76` | `9189911649ad5d23c7b8dd149dbb98660f39040e13f7463cf86080cf3fb76783` |
