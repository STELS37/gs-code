# Pure-GS Subsystem: `binary` (`src/selfhost/binary.gs`)

- **Sources**: unmodified `src/selfhost/binary.gs` (`3,778 B`, 12 functions, 64 KiB block framing / record offset & length math; **zero edits to `src/selfhost/*.gs`**)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` (`env -i PATH=""`, `--regions 0 --scalar-result`)
- **Hardening**: `DET=true` (`5/5`), `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED `44/44` (`39/39` differential parity + `5/5` fail-closed empty-stdin guards)** (`env -i PATH=""`, `p50=0.427ms`, `min=0.296ms`, `max=10.906ms`):
  - `binary_floor_blocks`: `n in [0, 1, 65535, 65536, 65537, 131072, 1000000, 1048576, 1073741824]` (`9/9`)
  - `binary_blocks`: `n in [0, 1, 65535, 65536, 65537, 131072, 1000000, 1048576, 1073741824]` (`9/9`)
  - `binary_physical_bytes`: `n in [0, 1, 65535, 65536, 65537, 131072, 1000000, 1048576, 1073741824]` (`9/9`)
  - `binary_record_offset`: `index in [0, 1, 2, 16, 1024]` (`5/5`)
  - `binary_record_length`: `(0,0), (65536,0), (65536,1), (65537,0), (65537,1), (65537,2), (200000,3)` (`7/7`)
  - Empty-stdin fail-closed guards (`5/5`, `rc!=0`)

## Binaries (`bin/`, total `32,808 B`, 5 ELFs)

| Binary | Ordinal | Entrypoint | Size | SHA-256 | ABI (`scalars`) |
|---|---:|---|---:|---|---:|
| `bin/binary_blocks.elf` | `8` | `binary_blocks(n:int)->int` | `9,689 B` | `95597125b9e920420825f149150111789b10d2cf28b088e3c63b65a13a54e2ee` | `1` |
| `bin/binary_floor_blocks.elf` | `7` | `binary_floor_blocks(n:int)->int` | `9,395 B` | `3db46bf0b7bb9a97d8ef0cca6ebd78979000b76f48d1f72809f00aed11ba561b` | `1` |
| `bin/binary_physical_bytes.elf` | `9` | `binary_physical_bytes(n:int)->int` | `10,184 B` | `1ffe27e51ac52fab0f69d00723ff525507314e1d714913f555fbb995770ee909` | `1` |
| `bin/binary_record_length.elf` | `11` | `binary_record_length(n:int,index:int)->int` | `1,775 B` | `57ec2dcb5b60ab6ef687b766fd49fccd31d3be9bcca4c64058dd9438a54c18cb` | `2` |
| `bin/binary_record_offset.elf` | `10` | `binary_record_offset(index:int)->int` | `1,765 B` | `02717788fafaa4be2c4acf538c3d8ef53c0c961782163baafed28c0272161eb2` | `1` |
