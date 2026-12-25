# GS Code Pure-GS Bundle #90 (`next-268..270`)

- Toolchain: `/srv/projects/gs-code/selfhost-pure-gs/bin/gs_launcher_p2.elf` + `/tmp/gs-revolution/stack98-rc/gen4` (`--ordinal -1 --regions 0 --scalars 8 --scalar-result`, `env -i PATH=""`)
- Gates: `/tmp/gs-locks/gs_bundle_gate/bin/gs_bundle_gate.elf`, `/tmp/gs-locks/gs_verify_all_3/bin/gs_verify_all_3.elf`
- Guard: `/srv/projects/gs-code/src/selfhost/sha256.gs` (`d941f3f09fbba0a23e0d0d429082652816ad06e0c83822c47032afb24a218f69`)

| Core | Source | `.gs` B | `.elf` B | ELF64 SHA-256 | Parity | Speedup |
| --- | --- | ---: | ---: | --- | --- | ---: |
| `next-268` | `src/generated/native-ordered-page.mjs` (`1,149 B`) | `897` | `3,440` | `4e1f0e9b3f294ef0dd7a295abc930e76bb24b26f1f8d8ccb99f213b6afc1f54e` | `86/86` | `81.47x` |
| `next-269` | `src/generated/native-ordered-page-s32.mjs` (`1,151 B`) | `1,018` | `3,648` | `4dde71c5e0bc684f40fd868fd98bcffba7103ff7a254878a30c4ec67f9206906` | `54/54` | `53.14x` |
| `next-270` | `src/generated/native-parser.mjs` (`1,348 B`) | `1,447` | `5,472` | `c15336d287c9f2a17b6121e232388f1d6d804aebf6c62c0dc26647a452945944` | `126/126` + `6/6 Node` | `48.94x` |
