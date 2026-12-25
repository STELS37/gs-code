# gs-code Staging Bundle #81

- **Directory:** `/tmp/gs-staging-src-bundle-81/`
- **Compiler:** `/tmp/gs-revolution/stack101-s3-unblock/gen4` (`env -i PATH=""`)
- **Gates:** `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf` & `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- **Totals:** `3` cores (`next-241`–`next-243`), `20,048 B` ELF64, `6,231 B` `.gs`
- **Hygiene:** `DET=true`, `ZERO_LIBC=true`, `DYN_SEC=0`, `INTERP=0`, `NEEDED=0`, `HYG=1`, `ALL3=1`, `GATE_VERDICT=1`, `JS_MJS_COUNT=0`, `MCPBACKUP_COUNT=0`

| Stage | Source script | Pure-GS `.gs` (`0644`) | `.elf` (`0755`) | `.gs` SHA-256 | `.elf` SHA-256 |
| --- | --- | --- | --- | --- | --- |
| `next-241` | `native-machine-targets.mjs` | `src/native_machine_targets_core.gs` (`2,391 B`) | `bin/native_machine_targets_core.elf` (`8,320 B`) | `c9482363ce08513ab8621cf093db47b2c7b97ff9515f9069dad3c6d99f785cd1` | `6703c99a89fa26d5af8feae996dbd7a3a50bdb26ff1208c4a9324db36c6f5c31` |
| `next-242` | `native-value-coordinates.mjs` | `src/gs_value_coordinates_core.gs` (`2,649 B`) | `bin/gs_value_coordinates_core.elf` (`7,280 B`) | `c19145a24067013b34affc913e73e263eec048ade2bd686c5fa8345d6c65ebf7` | `1a621fd40e1f8080d029f1bdd3a84cbeada652ea26416b0e71c9bef8d6413747` |
| `next-243` | `evolution-rewrite.mjs` | `src/gs_evolution_rewrite_core.gs` (`1,191 B`) | `bin/gs_evolution_rewrite_core.elf` (`4,448 B`) | `5e2fe71610b34f90638d1ada553c69d38d1dad083b6c87d07cd2699ae04e429e` | `cb8ce624fab9f18922a3860c4c06264170a3b47f1044dd7ea3cbdcad5a636491` |
