# GS Code Pure-GS Bundle #102 (`next-301..303`)

- Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8 --scalar-result`, `env -i PATH=""`)
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf`, `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- Guard: `/srv/projects/gs-code/src/selfhost/sha256.gs` (`d941f3f09fbba0a23e0d0d429082652816ad06e0c83822c47032afb24a218f69`)

| Core | Source | `.gs` B | `.elf` B | ELF64 SHA-256 | Parity |
| --- | --- | ---: | ---: | --- | --- |
| `next-301` | `src/generated/native-source-inventory-resolver-linux.mjs` | `1623` | `6096` | `2dd81dc289ee27f6fa323dd03e71e5da9d6362e179fa444b94215d4ce210f911` | `40/40` |
| `next-302` | `src/generated/native-index-search-linux.mjs` | `1609` | `6080` | `fd64cc7f641b398e95a09210195362b0b097adc8598000ae72ee84e36b1c84f7` | `40/40` |
| `next-303` | `src/generated/native-x86-vector.mjs` | `1622` | `5264` | `5d0f35c79e3db979624bad24e105d96da3bfc6aa879fa0a456da1521ca0e2e9a` | `40/40` |
