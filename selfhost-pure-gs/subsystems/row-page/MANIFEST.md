# Pure-GS Subsystem: `row-page` (`src/selfhost/row-page.gs`)

- **Sources**: unmodified `src/selfhost/row-page.gs` (`25,560 B`, 94 functions)
- **Entrypoint**: `row_span_directory_lookup(s:ints,base:int,capacity:int,offset:int,bytes:int) -> ints` (`--ordinal 93`)
- **Build Flags**: `--ordinal 93 --regions 1 --scalars 4 --geo 1048576,0,0 --region-result` (no `--zero-owned`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/row-page.elf` (`25,256 B`)
- **SHA-256**: `8b1d368e889844bfcd74376df5a79cfcacb3f351f107fd04b5c47ad7a324d277`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 16/16 differential parity** against reference WASM (`src/generated/native-row-page.mjs`, `row_span_directory_lookup$word`): 14/14 full-arena bit-exact matches (multi-segment live/dead slots, unaligned offset, oversize bytes, misses before/between/after segments, `count=0`, `count>cap`) + 2/2 negative precondition guards (`bytes=0`, `offset<32`) returning `out[0]=4` where WASM traps.
- **Latency** (`env -i PATH=""`, 16 runs): ELF `min=1.28ms`, `p50=1.71ms`, `max=11.18ms` (WASM `p50=0.006ms`)
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), i64le(base), i64le(capacity), i64le(offset), i64le(bytes) || s[len0]`. Output: `s[len0]` (`i32le`).
