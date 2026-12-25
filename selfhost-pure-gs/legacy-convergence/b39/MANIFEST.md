# Legacy Convergence — Batch 39 (`b39`)

- **Base**: `origin/main` (`bf57ab2a`)
- **Branch**: `feat/legacy-convergence-b39-20261225`
- **Target**: `x86_64-linux-gnu` zero-libc static ELF64 (`DET=true`, `INTERP=0 DYN_SEC=0 NEEDED=0`)
- **Parity (`env -i PATH=""`)**: `GS_LC_B39_PARITY=65/65 FAIL=0`

## Modules

| Source | Binary | Size (B) | SHA256 | DET | INTERP / DYN / NEEDED |
| --- | --- | ---: | --- | --- | --- |
| `src/native-parser-graph.mjs` | `bin/gs_native_parser_graph.elf` | 13408 | `811015370efeb66a8edd0fbdb0ea214b43b9e411b8a9bdadbf9ee895ebb64324` | `true` | `0 / 0 / 0` |
| `src/native-parser.mjs` | `bin/gs_native_parser.elf` | 13328 | `dd83b3d71049e6c12b581df53dcc44bed7f6015a9a1ead6a2341219a35da2c8a` | `true` | `0 / 0 / 0` |
| `src/native-persistent-sequence.mjs` (from `3645f0dc^`) | `bin/gs_native_persistent_sequence.elf` | 13208 | `132a0fad1cf200489e46d2e56de63eb848040989f0becc3a2a5f40213ddcb23c` | `true` | `0 / 0 / 0` |

## Totals

- **Batch 39**: `3` ELF64, `39,944 B`, `65/65` parity
- **Cumulative (`b1`–`b39`)**: `117` ELF64, `1,330,960 B`, `1,855/1,855` parity
