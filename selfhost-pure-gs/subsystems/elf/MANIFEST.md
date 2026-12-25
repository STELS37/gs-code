# Pure-GS Subsystem: `elf` (`src/selfhost/elf.gs`)

- **Sources**: unmodified `src/selfhost/elf.gs` (`6,946 B`, 36 functions)
- **Entrypoint**: `elf_effect_setup_at(i:int) -> int` (`--ordinal 35`)
- **Build Flags**: `--ordinal 35 --regions 0 --scalars 1 --scalar-result`
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/elf.elf` (`6,848 B`)
- **SHA-256**: `3965828e04fab0a52ac73930ca542e201fa9b424aaa6bd8de147763a7947f4e7`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 81/81 differential parity** against reference WASM (`src/generated/native-elf.mjs`, `elf_effect_setup_at`, `elf_effect_setup_len=79`): 80/80 bit-exact over `i=0..79` (full table + OOB `i=79`) + 1/1 negative-index guard (`i=-1 -> rc=3`).
- **Latency** (`env -i PATH=""`, 81 runs): ELF `min=0.85ms`, `p50=1.217ms`, `max=6.68ms` (WASM `p50=0.003ms`)
- **Wire ABI**: `i64le(i)`. Output: `i64le(byte_val)`.
