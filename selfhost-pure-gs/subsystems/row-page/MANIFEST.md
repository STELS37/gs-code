# Pure-GS Subsystem: `row-page` (`src/selfhost/row-page.gs`)

- **Sources**: unmodified `src/selfhost/row-page.gs` (`26,451 B`, 96 functions; post `44a65c5` `+2` functions: `row_span_dir_mul_step`, `row_span_dir_fits`)
- **Entrypoint**: `row_span_directory_lookup(s:ints,base:int,capacity:int,offset:int,bytes:int) -> ints` (`--ordinal 95`)
- **Build Flags**: `--ordinal 95 --regions 1 --scalars 4 --geo 1048576,0,0 --region-result` (no `--zero-owned`)
- **Toolchain**: `scripts/build-pure-gs.sh` (`selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen`, `env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/row-page.elf` (`14,213 B`)
- **SHA-256**: `4eb0de137e6f4cc8a0dba00c7d7286b9d429d1b6ce811cf97466d6cc8badd911`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: Rebuilt at `--ordinal 95` post `44a65c5`; verified `gs_elf64_guard.elf` pass and `row_span_directory_lookup` negative/empty precondition parity (`bytes=0` -> `out[0]=4`, `offset<32` -> `out[0]=4`, `count=0` -> `out[0]=2`).
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), i64le(base), i64le(capacity), i64le(offset), i64le(bytes) || s[len0]`. Output: `s[len0]` (`i32le`).
