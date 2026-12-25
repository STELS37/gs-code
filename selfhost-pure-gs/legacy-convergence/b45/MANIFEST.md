# Legacy Convergence — Batch 45 (`b45`)

- **Base**: `origin/main` (`7ec26ab9`)
- **Branch**: `feat/legacy-convergence-b45-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B45_PARITY=45/45 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `src/graph.mjs` | `bin/gs_graph.elf` | 12080 | `d3fce48a838952ad905e5ea1e4e7e9562644a1bf9acf355e407e9f72f9c72784` | `true` | `0 / 0 / 0` |
| `src/snapshot.mjs` | `bin/gs_snapshot.elf` | 12528 | `f341e871e7036a5b6ac77b5b6e49edc9b882a77aa0c2949c60251a5d1029e9d7` | `true` | `0 / 0 / 0` |
| `src/zero-dep-schema.mjs` | `bin/gs_zero_dep_schema.elf` | 12496 | `40468a74e8b8e5eaa7df8b51abf24f15423a0bf3f65928f6c9e92be18e960b15` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 45**: `3` ELF64, `37,104 B`, `45/45` parity
- **Cumulative (`b1`–`b45`)**: `135` ELF64, `1,558,080 B`, `2,109/2,109` parity
