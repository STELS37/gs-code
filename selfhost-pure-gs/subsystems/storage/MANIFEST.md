# Pure-GS Subsystem: `storage` (`src/selfhost/storage.gs`)

- **Sources**: unmodified `src/selfhost/storage.gs` (`12,023 B`, 38 functions)
- **Entrypoint**: `storage_stream_slot(lanes:int,pitch:int,slots:int,index:int) -> int` (`--ordinal 37`)
- **Build Flags**: `--ordinal 37 --regions 0 --scalars 4 --scalar-result`
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/storage.elf` (`1,776 B`)
- **SHA-256**: `45bef42131cd81e4102f198b969eb815677ead845a58476efdb2e10ccda5cf62`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: **VERIFIED 9/9 differential parity** against reference WASM (`src/generated/native-storage.mjs`, `storage_stream_slot`): 8/8 valid domain cases bit-exact + 1/1 negative-lanes guard (`lanes=-1 -> rc=3`). Note: 3 positive `requires` guards (`pitch=0`, `slots=0`, `index>=slots`) trap in the JS reference while ELF returns `rc=0`.
- **Latency** (`env -i PATH=""`, 12 runs): ELF `min=1.17ms`, `p50=1.512ms`, `max=3.05ms` (WASM `p50=0.007ms`)
- **Wire ABI**: `i64le(lanes), i64le(pitch), i64le(slots), i64le(index)`. Output: `i64le(slot_offset)`.
