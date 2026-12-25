# Pure-GS Subsystem: `mlkem-protocol` (`src/selfhost/{keccak,pq-packed,mlkem-polynomial,mlkem-protocol}.gs`)

- **Sources**: unmodified `keccak.gs` + `pq-packed.gs` + `mlkem-polynomial.gs` + `mlkem-protocol.gs` (`29,985 B`, 150 functions)
- **Entrypoint**: `kem_protocol(s:ints,mode:int,k:int,budget:int) -> ints` (`--ordinal 148`)
- **Build Flags**: `--ordinal 148 --regions 1 --scalars 3 --geo 1048576,0,0 --region-result` (no `--zero-owned`)
- **Toolchain**: `selfhost-pure-gs/bin/gs_launcher_p2.elf` + `selfhost-pure-gs/gen` (`env -i PATH=""`, post `292b6bf` `FN_MAX=1024`)
- **Binary**: `bin/mlkem-protocol.elf` (`103,368 B`)
- **SHA-256**: `f31acf23818ff3147a59c0468750e0420de03c4e294b66ed7285fe45577e9f81`
- **Hardening**: `DET=true`, `ZERO_LIBC=true`, `INTERP=0`, `DYN_SEC=0`, `NEEDED=0`
- **Verification Status**: Compiled deterministically; negative-guard paths (`k=1`, `mode=3`, `budget=0`) pass with `rc=0, st=0, off=0, len=0, code=0` (`2.7–4.2ms`). Full keygen/encap/decap happy-path parity vs `src/generated/native-mlkem-protocol.mjs` WASM KAT vectors is **OPEN** (both compiled ELF `rc=3` and WASM reference `rc=1, st=0` reject unseeded/unpopulated arena calls on `mode=0, k=2, budget=1..1000`).
- **Latency** (`env -i PATH=""`, 8 runs): `min=2.55ms`, `p50=3.30ms`, `max=6.55ms`
- **Wire ABI (`native-linux-regions-v1`)**: `u64le(len0), i64le(mode), i64le(k), i64le(budget) || s[len0]`. Output: `s[len0]` (`i32le`).
